interface AdminEnvironment {
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_SESSION_SECRET?: string;
  ADMIN_LOGIN_RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
}

const COOKIE = '__Host-shivansh-admin';
const SESSION_SECONDS = 3600;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const ABOUT_VIDEO_SLOT = 'primary';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ABOUT_VIDEO_STORAGE_PATH_PATTERN = /^about_hero_video\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/i;
const encoder = new TextEncoder();
const extensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

type FixedLengthStreamConstructor = new (expectedLength: number) => TransformStream<Uint8Array, Uint8Array>;

function reply(status: number, body: Record<string, unknown>, cookie?: string) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) },
  });
}

function sessionCookie(value: string, age: number) {
  return `${COOKIE}=${value}; Max-Age=${age}; Path=/; Secure; HttpOnly; SameSite=Strict`;
}

async function signingKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function hex(data: ArrayBuffer) {
  return Array.from(new Uint8Array(data), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function verifyAdminSession(request: Request, key: CryptoKey) {
  const cookie = request.headers.get('Cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const match = cookie?.match(/^(\d{1,12}\.[0-9a-f-]{36})\.([0-9a-f]{64})$/);
  if (!match || Number(match[1].split('.')[0]) <= Math.floor(Date.now() / 1000)) return false;
  const signature = Uint8Array.from(match[2].match(/../g)!, (byte) => parseInt(byte, 16));
  return crypto.subtle.verify('HMAC', key, signature, encoder.encode(match[1]));
}

async function readBody(request: Request, maxBytes: number): Promise<ArrayBuffer> {
  if (Number(request.headers.get('Content-Length')) > maxBytes) throw new RangeError('Size limit exceeded');
  const reader = request.body?.getReader();
  const data = new Uint8Array(maxBytes);
  let offset = 0;
  while (reader) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.byteLength > maxBytes) {
      void reader.cancel().catch(() => undefined);
      throw new RangeError('Size limit exceeded');
    }
    data.set(value, offset);
    offset += value.byteLength;
  }
  return data.buffer.slice(0, offset);
}

async function login(request: Request, env: AdminEnvironment, key: CryptoKey) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const { success } = await env.ADMIN_LOGIN_RATE_LIMITER!.limit({ key: ip });
  if (!success) return reply(429, { ok: false, error: 'Too many attempts. Try again in a minute.' });

  let credentials: { username?: unknown; password?: unknown };
  try {
    credentials = JSON.parse(new TextDecoder().decode(await readBody(request, 1024)));
  } catch {
    return reply(400, { ok: false, error: 'Invalid login request.' });
  }
  if (typeof credentials?.password !== 'string' || typeof credentials.username !== 'string') {
    return reply(400, { ok: false, error: 'Invalid login request.' });
  }
  const digest = hex(await crypto.subtle.digest('SHA-256', encoder.encode(credentials.password)));
  const expectedSignature = await crypto.subtle.sign('HMAC', key, encoder.encode(env.ADMIN_PASSWORD_HASH));
  const matches = await crypto.subtle.verify('HMAC', key, expectedSignature, encoder.encode(digest));
  if (!matches || credentials.username !== env.ADMIN_USERNAME) {
    return reply(401, { ok: false, error: 'Incorrect username or password.' });
  }
  const payload = `${Math.floor(Date.now() / 1000) + SESSION_SECONDS}.${crypto.randomUUID()}`;
  const signature = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  return reply(200, { ok: true }, sessionCookie(`${payload}.${signature}`, SESSION_SECONDS));
}

function matchesImage(bytes: Uint8Array, type: string) {
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte);
  return new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF'
    && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP';
}

async function publishMedia(request: Request, env: AdminEnvironment) {
  const origin = env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const secret = env.SUPABASE_SECRET_KEY?.trim();
  if (!origin || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) || !secret?.startsWith('sb_secret_')) {
    return reply(503, { ok: false, error: 'Media publishing is not configured.' });
  }
  if (!request.headers.get('Content-Type')?.startsWith('multipart/form-data;')) {
    return reply(415, { ok: false, error: 'Select an image file.' });
  }

  let form: FormData;
  try {
    const body = await readBody(request, MAX_IMAGE_BYTES + 16 * 1024);
    form = await new Response(body, { headers: { 'Content-Type': request.headers.get('Content-Type')! } }).formData();
  } catch (error) {
    return reply(error instanceof RangeError ? 413 : 400, { ok: false, error: 'Choose a valid image of up to 5 MB.' });
  }
  const field = (name: string) => String(form.get(name) ?? '').trim();
  const section = field('section');
  const slot = field('slot');
  const title = field('title');
  const altText = field('altText');
  const category = field('category');
  const isSlotted =
    section === 'processing_line' || section === 'equipment' || section === 'facilities';
  const validCategories = ['processing-line', 'equipment', 'installation'];
  if (!['gallery', 'homepage_hero', 'processing_line', 'equipment', 'facilities'].includes(section)
    || !title || title.length > 160 || altText.length > 240
    || (isSlotted && (!slot || slot.length > 160 || !/^[a-z0-9-]+$/.test(slot)))
    || (section === 'gallery' && category !== '' && !validCategories.includes(category))) {
    return reply(400, { ok: false, error: 'Check the image name and destination.' });
  }
  const file = form.get('image');
  if (!(file instanceof File) || file.size <= 0 || file.size > MAX_IMAGE_BYTES || !extensions.has(file.type)
    || !matchesImage(new Uint8Array(await file.slice(0, 12).arrayBuffer()), file.type)) {
    return reply(400, { ok: false, error: 'Choose a JPEG, PNG, or WebP image up to 5 MB.' });
  }

  const id = crypto.randomUUID();
  const path = `${section}/${id}.${extensions.get(file.type)}`;
  try {
    const upload = await fetch(`${origin}/storage/v1/object/website-media/${path}`, {
      method: 'POST',
      headers: { apikey: secret, 'Content-Type': file.type },
      body: file,
    });
    if (!upload.ok) return reply(502, { ok: false, error: 'Image storage rejected the upload.' });

    const record = await fetch(`${origin}/rest/v1/website_media`, {
      method: 'POST',
      headers: { apikey: secret, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        id, section, slot: isSlotted ? slot : null, storage_path: path, title,
        alt_text: altText || title, is_published: true,
        metadata: section === 'gallery' && category ? { category } : {},
        display_order: isSlotted || section === 'homepage_hero' ? -2147483648 : 0,
      }),
    });
    if (!record.ok) return reply(502, { ok: false, error: 'The image uploaded, but publication could not be confirmed.' });
    const imageUrl = `${origin}/storage/v1/object/public/website-media/${path}`;
    return reply(201, { ok: true, id, section, slot: isSlotted ? slot : null, imageUrl });
  } catch {
    return reply(502, { ok: false, error: 'Publication could not be confirmed. Check the public page before retrying.' });
  }
}

const BUNDLED_GALLERY_ID_PATTERN = /^gal-[a-z0-9-]+$/;
const PRODUCT_GALLERY_ID_PATTERN = /^product-(processing-line|equipment)-[a-z0-9-]+$/;

async function removeGalleryMedia(request: Request, env: AdminEnvironment) {
  const origin = env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const secret = env.SUPABASE_SECRET_KEY?.trim();
  if (!origin || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) || !secret?.startsWith('sb_secret_')) {
    return reply(503, { ok: false, error: 'Media management is not configured.' });
  }

  let payload: { id?: unknown; source?: unknown };
  try {
    payload = JSON.parse(new TextDecoder().decode(await readBody(request, 1024)));
  } catch {
    return reply(400, { ok: false, error: 'Invalid removal request.' });
  }

  const source = typeof payload?.source === 'string' ? payload.source.trim() : '';
  const id = typeof payload?.id === 'string' ? payload.id.trim() : '';

  if (source !== 'uploaded' && source !== 'bundled' && source !== 'product') {
    return reply(400, { ok: false, error: 'Invalid gallery photo type.' });
  }

  try {
    if (source === 'uploaded') {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return reply(400, { ok: false, error: 'Invalid gallery photo identifier.' });
      }

      const params = new URLSearchParams({
        id: `eq.${id}`,
        section: 'eq.gallery',
        is_published: 'eq.true',
        select: 'id,section',
      });

      const updateRes = await fetch(`${origin}/rest/v1/website_media?${params.toString()}`, {
        method: 'PATCH',
        headers: {
          apikey: secret,
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ is_published: false }),
      });

      if (!updateRes.ok) {
        const errBody = (await updateRes.json().catch(() => null)) as { code?: unknown } | null;
        const code = typeof errBody?.code === 'string' ? errBody.code : '';
        console.error('Supabase gallery unpublish failed', { status: updateRes.status, code });
        if (updateRes.status === 403 || code === '42501') {
          return reply(503, {
            ok: false,
            error:
              'Gallery delete permission is not enabled in Supabase yet. Run migration 20261209010000_gallery_delete_support.sql in your Supabase SQL Editor and retry.',
          });
        }
        return reply(502, { ok: false, error: 'Could not remove this photo from the Gallery.' });
      }

      const updatedRows = (await updateRes.json().catch(() => null)) as unknown;
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        return reply(404, { ok: false, error: 'Gallery photo was not found or was already removed.' });
      }

      return reply(200, { ok: true, id, source: 'uploaded' });
    }

    if (source === 'bundled') {
      if (!BUNDLED_GALLERY_ID_PATTERN.test(id) || id.length > 64) {
        return reply(400, { ok: false, error: 'Invalid bundled gallery identifier.' });
      }
    } else if (!PRODUCT_GALLERY_ID_PATTERN.test(id) || id.length > 180) {
      return reply(400, { ok: false, error: 'Invalid product gallery identifier.' });
    }

    // Persistently hide bundled defaults or auto-included product photos from the Gallery
    // without ever modifying or deleting the underlying product photo in website_media.
    const hideRes = await fetch(`${origin}/rest/v1/hidden_gallery_defaults?on_conflict=bundled_id`, {
      method: 'POST',
      headers: {
        apikey: secret,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
      body: JSON.stringify({ bundled_id: id }),
    });

    if (!hideRes.ok) {
      const errBody = (await hideRes.json().catch(() => null)) as { code?: unknown } | null;
      const code = typeof errBody?.code === 'string' ? errBody.code : '';
      console.error('Supabase gallery hide failed', { status: hideRes.status, code, source });
      if (
        hideRes.status === 404 ||
        hideRes.status === 403 ||
        code === '42P01' ||
        code === 'PGRST205' ||
        code === '42501' ||
        code === '23514'
      ) {
        const migrationName =
          source === 'product'
            ? '20261211000000_gallery_product_hide_support.sql'
            : '20261209010000_gallery_delete_support.sql';
        return reply(503, {
          ok: false,
          error: `Gallery visibility setup is not applied in Supabase yet. Run migration ${migrationName} in your Supabase SQL Editor and retry.`,
        });
      }
      return reply(502, {
        ok: false,
        error:
          source === 'product'
            ? 'Could not hide this product photo from the Gallery.'
            : 'Could not hide this bundled photo from the Gallery.',
      });
    }

    return reply(200, { ok: true, id, source });
  } catch {
    return reply(502, { ok: false, error: 'Could not confirm removal. Please refresh and try again.' });
  }
}

async function restoreGalleryMedia(request: Request, env: AdminEnvironment) {
  const origin = env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const secret = env.SUPABASE_SECRET_KEY?.trim();
  if (!origin || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) || !secret?.startsWith('sb_secret_')) {
    return reply(503, { ok: false, error: 'Media management is not configured.' });
  }

  let payload: { id?: unknown };
  try {
    payload = JSON.parse(new TextDecoder().decode(await readBody(request, 1024)));
  } catch {
    return reply(400, { ok: false, error: 'Invalid restore request.' });
  }

  const id = typeof payload?.id === 'string' ? payload.id.trim() : '';
  if (!PRODUCT_GALLERY_ID_PATTERN.test(id) || id.length > 180) {
    return reply(400, { ok: false, error: 'Invalid product gallery identifier.' });
  }

  try {
    const params = new URLSearchParams({ bundled_id: `eq.${id}` });
    const restoreRes = await fetch(`${origin}/rest/v1/hidden_gallery_defaults?${params.toString()}`, {
      method: 'DELETE',
      headers: {
        apikey: secret,
        Accept: 'application/json',
        Prefer: 'return=minimal',
      },
    });

    if (!restoreRes.ok) {
      const errBody = (await restoreRes.json().catch(() => null)) as { code?: unknown } | null;
      const code = typeof errBody?.code === 'string' ? errBody.code : '';
      console.error('Supabase gallery restore failed', { status: restoreRes.status, code });
      if (
        restoreRes.status === 404 ||
        restoreRes.status === 403 ||
        code === '42P01' ||
        code === 'PGRST205' ||
        code === '42501'
      ) {
        return reply(503, {
          ok: false,
          error:
            'Gallery visibility setup is not applied in Supabase yet. Run migration 20261211000000_gallery_product_hide_support.sql in your Supabase SQL Editor and retry.',
        });
      }
      return reply(502, { ok: false, error: 'Could not restore this photo to the Gallery.' });
    }

    return reply(200, { ok: true, id });
  } catch {
    return reply(502, { ok: false, error: 'Could not confirm restore. Please refresh and try again.' });
  }
}

function matchesMp4Header(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  // ISO BMFF / MP4 box starts with a 4-byte size followed by 'ftyp'
  const isFtyp =
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70;
  if (!isFtyp) return false;
  const boxSize =
    ((bytes[0] << 24) >>> 0) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3];
  return boxSize >= 12 && boxSize <= 128;
}

function sanitizeVideoFileName(rawHeader: string | null): string {
  if (!rawHeader) return 'about-hero-video.mp4';
  let decoded = rawHeader;
  try {
    decoded = decodeURIComponent(rawHeader);
  } catch {
    // Keep raw value if percent-decoding fails
  }
  const cleaned = decoded
    .replace(/[\r\n\0/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  if (!cleaned) return 'about-hero-video.mp4';
  return cleaned.toLowerCase().endsWith('.mp4') ? cleaned : `${cleaned}.mp4`;
}

async function fetchActiveAboutVideos(
  origin: string,
  secret: string
): Promise<{ ok: boolean; status: number; code: string; rows: Array<{ id: string; storage_path: string; title: string }> }> {
  const params = new URLSearchParams({
    section: 'eq.about_hero_video',
    slot: `eq.${ABOUT_VIDEO_SLOT}`,
    is_published: 'eq.true',
    order: 'display_order.asc,created_at.desc',
    select: 'id,storage_path,title',
  });

  const res = await fetch(`${origin}/rest/v1/website_media?${params.toString()}`, {
    method: 'GET',
    headers: {
      apikey: secret,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { code?: unknown } | null;
    const code = typeof errBody?.code === 'string' ? errBody.code : '';
    return { ok: false, status: res.status, code, rows: [] };
  }

  const rawRows = (await res.json().catch(() => null)) as unknown;
  const rows: Array<{ id: string; storage_path: string; title: string }> = [];
  if (Array.isArray(rawRows)) {
    for (const row of rawRows) {
      if (
        row &&
        typeof row === 'object' &&
        typeof (row as { id?: unknown }).id === 'string' &&
        typeof (row as { storage_path?: unknown }).storage_path === 'string'
      ) {
        rows.push({
          id: (row as { id: string }).id,
          storage_path: (row as { storage_path: string }).storage_path,
          title:
            typeof (row as { title?: unknown }).title === 'string'
              ? (row as { title: string }).title
              : 'About Us Hero Video',
        });
      }
    }
  }
  return { ok: true, status: 200, code: '', rows };
}

async function deleteAboutVideoStorageObject(
  origin: string,
  secret: string,
  storagePath: string
): Promise<boolean> {
  if (!ABOUT_VIDEO_STORAGE_PATH_PATTERN.test(storagePath)) {
    return false;
  }
  try {
    const res = await fetch(`${origin}/storage/v1/object/website-media/${storagePath}`, {
      method: 'DELETE',
      headers: {
        apikey: secret,
        Accept: 'application/json',
      },
    });
    if (res.ok || res.status === 404) {
      return true;
    }
    console.error('Supabase storage delete failed for about hero video', {
      status: res.status,
      storagePath,
    });
    return false;
  } catch {
    console.error('Supabase storage delete network error for about hero video');
    return false;
  }
}

async function uploadAboutHeroVideo(request: Request, env: AdminEnvironment) {
  const origin = env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const secret = env.SUPABASE_SECRET_KEY?.trim();
  if (!origin || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) || !secret?.startsWith('sb_secret_')) {
    return reply(503, { ok: false, error: 'Media publishing is not configured.' });
  }

  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!contentType.startsWith('video/mp4')) {
    return reply(415, { ok: false, error: 'Choose an MP4 video file (.mp4).' });
  }

  const rawLength = request.headers.get('Content-Length');
  const contentLength = rawLength ? Number(rawLength) : NaN;
  if (!Number.isInteger(contentLength) || contentLength <= 12) {
    return reply(400, { ok: false, error: 'Choose a valid MP4 video file.' });
  }
  if (contentLength > MAX_VIDEO_BYTES) {
    return reply(413, { ok: false, error: 'Choose an MP4 video of 50 MB or smaller.' });
  }

  const expectedHeader = request.headers.get('X-Expected-Current-Id');
  const expectedCurrentId = expectedHeader !== null ? expectedHeader.trim() : null;
  if (expectedCurrentId !== null && expectedCurrentId !== '' && !UUID_PATTERN.test(expectedCurrentId)) {
    return reply(400, { ok: false, error: 'Invalid active video reference.' });
  }

  const fileName = sanitizeVideoFileName(request.headers.get('X-File-Name'));

  try {
    const activeCheck = await fetchActiveAboutVideos(origin, secret);
    if (!activeCheck.ok) {
      console.error('Supabase active about video check failed', {
        status: activeCheck.status,
        code: activeCheck.code,
      });
      if (activeCheck.status === 403 || activeCheck.code === '42501') {
        return reply(503, {
          ok: false,
          error:
            'About hero video permissions are not enabled in Supabase yet. Run migration 20261211010000_about_hero_video_support.sql in your Supabase SQL Editor and retry.',
        });
      }
      return reply(502, { ok: false, error: 'Could not verify the current published video.' });
    }

    const activeRows = activeCheck.rows;
    const activeId = activeRows[0]?.id ?? '';
    if (expectedCurrentId !== null && activeId !== expectedCurrentId) {
      return reply(409, {
        ok: false,
        error:
          'Another video update was saved since this page loaded. Refresh to review the latest video before replacing it.',
      });
    }

    const reader = request.body?.getReader();
    if (!reader) {
      return reply(400, { ok: false, error: 'No video file data was received.' });
    }

    // Read only enough bytes to validate the MP4 'ftyp' container header before streaming to Storage.
    const initialChunks: Uint8Array[] = [];
    let initialBytes = 0;
    let streamEndedEarly = false;

    while (initialBytes < 16) {
      const { value, done } = await reader.read();
      if (done) {
        streamEndedEarly = true;
        break;
      }
      if (value && value.byteLength > 0) {
        if (initialBytes + value.byteLength > MAX_VIDEO_BYTES) {
          void reader.cancel().catch(() => undefined);
          return reply(413, { ok: false, error: 'Choose an MP4 video of 50 MB or smaller.' });
        }
        initialChunks.push(value);
        initialBytes += value.byteLength;
      }
    }

    const headerSample = new Uint8Array(Math.min(initialBytes, 16));
    let headerOffset = 0;
    for (const chunk of initialChunks) {
      const take = Math.min(chunk.byteLength, headerSample.byteLength - headerOffset);
      if (take > 0) {
        headerSample.set(chunk.subarray(0, take), headerOffset);
        headerOffset += take;
      }
      if (headerOffset >= headerSample.byteLength) break;
    }

    if (!matchesMp4Header(headerSample)) {
      void reader.cancel().catch(() => undefined);
      return reply(400, {
        ok: false,
        error: 'The selected file is not a valid MP4 video (.mp4).',
      });
    }

    const id = crypto.randomUUID();
    const storagePath = `about_hero_video/${id}.mp4`;

    // Stream directly to Supabase Storage with zero full-file buffering in Worker memory.
    const FixedLengthStreamCtor = (globalThis as unknown as {
      FixedLengthStream?: FixedLengthStreamConstructor;
    }).FixedLengthStream;

    const streamPair = FixedLengthStreamCtor
      ? new FixedLengthStreamCtor(contentLength)
      : new TransformStream<Uint8Array, Uint8Array>();

    const writer = streamPair.writable.getWriter();
    let streamedBytes = 0;
    let streamError: string | null = null;

    const pumpPromise = (async () => {
      try {
        for (const chunk of initialChunks) {
          streamedBytes += chunk.byteLength;
          if (streamedBytes > MAX_VIDEO_BYTES || streamedBytes > contentLength) {
            streamError = 'size';
            await writer.abort(new RangeError('Video size limit exceeded'));
            void reader.cancel().catch(() => undefined);
            return;
          }
          await writer.write(chunk);
        }

        if (!streamEndedEarly) {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (!value || value.byteLength === 0) continue;
            streamedBytes += value.byteLength;
            if (streamedBytes > MAX_VIDEO_BYTES || streamedBytes > contentLength) {
              streamError = 'size';
              await writer.abort(new RangeError('Video size limit exceeded'));
              void reader.cancel().catch(() => undefined);
              return;
            }
            await writer.write(value);
          }
        }

        if (streamedBytes !== contentLength) {
          streamError = 'incomplete';
          await writer.abort(new Error('Incomplete upload stream'));
          return;
        }

        await writer.close();
      } catch {
        if (!streamError) {
          streamError = 'aborted';
        }
        void reader.cancel().catch(() => undefined);
      }
    })();

    const uploadHeaders: Record<string, string> = {
      apikey: secret,
      'Content-Type': 'video/mp4',
      'Cache-Control': '31536000',
    };
    if (!FixedLengthStreamCtor) {
      uploadHeaders['Content-Length'] = String(contentLength);
    }

    let uploadRes: Response;
    try {
      uploadRes = await fetch(`${origin}/storage/v1/object/website-media/${storagePath}`, {
        method: 'POST',
        headers: uploadHeaders,
        body: streamPair.readable,
      });
    } catch (fetchErr) {
      void writer.abort(fetchErr).catch(() => undefined);
      await pumpPromise;
      if (streamError === 'size') {
        return reply(413, { ok: false, error: 'Choose an MP4 video of 50 MB or smaller.' });
      }
      if (streamError === 'incomplete') {
        return reply(400, { ok: false, error: 'Upload did not finish completely. Please retry.' });
      }
      throw fetchErr;
    }
    await pumpPromise;

    if (streamError === 'size') {
      return reply(413, { ok: false, error: 'Choose an MP4 video of 50 MB or smaller.' });
    }
    if (streamError === 'incomplete') {
      return reply(400, { ok: false, error: 'Upload did not finish completely. Please retry.' });
    }

    if (!uploadRes.ok) {
      const storageErr = (await uploadRes.json().catch(() => null)) as {
        statusCode?: unknown;
        error?: unknown;
        message?: unknown;
      } | null;
      const errMessage = typeof storageErr?.message === 'string' ? storageErr.message.toLowerCase() : '';
      console.error('Supabase storage video upload failed', {
        status: uploadRes.status,
        error: typeof storageErr?.error === 'string' ? storageErr.error : '',
      });
      if (uploadRes.status === 413 || errMessage.includes('maximum allowed size')) {
        return reply(413, {
          ok: false,
          error:
            'Supabase Storage rejected the file size. Run migration 20261211010000_about_hero_video_support.sql (or raise the website-media bucket limit to 50 MB) and retry.',
        });
      }
      if (uploadRes.status === 415 || errMessage.includes('mime type')) {
        return reply(503, {
          ok: false,
          error:
            'MP4 uploads are not enabled on the website-media bucket yet. Run migration 20261211010000_about_hero_video_support.sql in your Supabase SQL Editor and retry.',
        });
      }
      return reply(502, {
        ok: false,
        error: 'Video storage rejected the upload. The current published video was not changed.',
      });
    }

    // Confirm publication in website_media only after storage upload succeeded.
    const title = 'About Shivansh Engineering Hero Video';
    const recordRes = await fetch(`${origin}/rest/v1/website_media`, {
      method: 'POST',
      headers: {
        apikey: secret,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        id,
        section: 'about_hero_video',
        slot: ABOUT_VIDEO_SLOT,
        storage_path: storagePath,
        title,
        alt_text: 'Shivansh Engineering precision metal processing line introduction video',
        is_published: true,
        display_order: -2147483648,
        metadata: {
          mimeType: 'video/mp4',
          sizeBytes: contentLength,
          fileName,
        },
      }),
    });

    if (!recordRes.ok) {
      const errBody = (await recordRes.json().catch(() => null)) as { code?: unknown } | null;
      const code = typeof errBody?.code === 'string' ? errBody.code : '';
      console.error('Supabase about hero video insert failed', { status: recordRes.status, code });
      // Roll back the orphaned storage file so previous public video stays live cleanly.
      await deleteAboutVideoStorageObject(origin, secret, storagePath);
      if (code === '23514' || recordRes.status === 403 || code === '42501') {
        return reply(503, {
          ok: false,
          error:
            'The About Us hero video database slot is not enabled yet. Run migration 20261211010000_about_hero_video_support.sql in your Supabase SQL Editor and retry.',
        });
      }
      return reply(502, {
        ok: false,
        error: 'The video could not be published. The previous video was kept active.',
      });
    }

    // Unpublish any superseded about_hero_video rows and clean up their storage objects.
    let cleanupWarning: string | undefined;
    if (activeRows.length > 0) {
      const unpublishParams = new URLSearchParams({
        section: 'eq.about_hero_video',
        slot: `eq.${ABOUT_VIDEO_SLOT}`,
        is_published: 'eq.true',
        id: `neq.${id}`,
      });

      const unpublishRes = await fetch(`${origin}/rest/v1/website_media?${unpublishParams.toString()}`, {
        method: 'PATCH',
        headers: {
          apikey: secret,
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ is_published: false }),
      });

      if (!unpublishRes.ok) {
        console.error('Failed to unpublish previous about hero video row', {
          status: unpublishRes.status,
        });
      }

      const failedDeletes: string[] = [];
      for (const oldRow of activeRows) {
        if (oldRow.storage_path && oldRow.storage_path !== storagePath) {
          const deleted = await deleteAboutVideoStorageObject(origin, secret, oldRow.storage_path);
          if (!deleted) {
            failedDeletes.push(oldRow.storage_path);
          }
        }
      }
      if (failedDeletes.length > 0) {
        cleanupWarning =
          'The new video is live, but the previous video file could not be removed from storage automatically.';
      }
    }

    const videoUrl = `${origin}/storage/v1/object/public/website-media/${storagePath}`;
    return reply(201, {
      ok: true,
      id,
      section: 'about_hero_video',
      slot: ABOUT_VIDEO_SLOT,
      videoUrl,
      title,
      fileName,
      sizeBytes: contentLength,
      replaced: activeRows.length > 0,
      ...(cleanupWarning ? { cleanupWarning } : {}),
    });
  } catch {
    return reply(502, {
      ok: false,
      error: 'Video upload could not be confirmed. The previous published video was not changed.',
    });
  }
}

async function deleteAboutHeroVideo(request: Request, env: AdminEnvironment) {
  const origin = env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const secret = env.SUPABASE_SECRET_KEY?.trim();
  if (!origin || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) || !secret?.startsWith('sb_secret_')) {
    return reply(503, { ok: false, error: 'Media management is not configured.' });
  }

  let payload: { id?: unknown };
  try {
    payload = JSON.parse(new TextDecoder().decode(await readBody(request, 1024)));
  } catch {
    return reply(400, { ok: false, error: 'Invalid delete request.' });
  }

  const id = typeof payload?.id === 'string' ? payload.id.trim() : '';
  if (!UUID_PATTERN.test(id)) {
    return reply(400, { ok: false, error: 'Invalid video identifier.' });
  }

  try {
    const activeCheck = await fetchActiveAboutVideos(origin, secret);
    if (!activeCheck.ok) {
      console.error('Supabase active about video lookup failed on delete', {
        status: activeCheck.status,
        code: activeCheck.code,
      });
      if (activeCheck.status === 403 || activeCheck.code === '42501') {
        return reply(503, {
          ok: false,
          error:
            'About hero video permissions are not enabled in Supabase yet. Run migration 20261211010000_about_hero_video_support.sql in your Supabase SQL Editor and retry.',
        });
      }
      return reply(502, { ok: false, error: 'Could not verify the active About Us hero video.' });
    }

    const activeRow = activeCheck.rows[0];
    if (!activeRow) {
      return reply(404, { ok: false, error: 'No published About Us hero video was found.' });
    }
    if (activeRow.id !== id) {
      return reply(409, {
        ok: false,
        error:
          'A newer video was published since this screen loaded. Refresh before deleting.',
      });
    }

    const params = new URLSearchParams({
      id: `eq.${id}`,
      section: 'eq.about_hero_video',
      slot: `eq.${ABOUT_VIDEO_SLOT}`,
      is_published: 'eq.true',
      select: 'id,storage_path',
    });

    const unpublishRes = await fetch(`${origin}/rest/v1/website_media?${params.toString()}`, {
      method: 'PATCH',
      headers: {
        apikey: secret,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ is_published: false }),
    });

    if (!unpublishRes.ok) {
      const errBody = (await unpublishRes.json().catch(() => null)) as { code?: unknown } | null;
      const code = typeof errBody?.code === 'string' ? errBody.code : '';
      console.error('Supabase about hero video delete failed', { status: unpublishRes.status, code });
      if (unpublishRes.status === 403 || code === '42501') {
        return reply(503, {
          ok: false,
          error:
            'Video delete permission is not enabled in Supabase yet. Run migration 20261211010000_about_hero_video_support.sql in your Supabase SQL Editor and retry.',
        });
      }
      return reply(502, { ok: false, error: 'Could not delete the About Us hero video.' });
    }

    const updatedRows = (await unpublishRes.json().catch(() => null)) as unknown;
    if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
      return reply(404, { ok: false, error: 'The About Us hero video was already removed.' });
    }

    const storagePath =
      typeof (updatedRows[0] as { storage_path?: unknown })?.storage_path === 'string'
        ? (updatedRows[0] as { storage_path: string }).storage_path
        : activeRow.storage_path;

    const storageDeleted = await deleteAboutVideoStorageObject(origin, secret, storagePath);
    const cleanupWarning = storageDeleted
      ? undefined
      : 'The video was removed from the About Us page (which now shows the fallback image), but the video file could not be deleted from Supabase Storage.';

    return reply(200, {
      ok: true,
      id,
      storageDeleted,
      ...(cleanupWarning ? { cleanupWarning } : {}),
    });
  } catch {
    return reply(502, { ok: false, error: 'Could not confirm video deletion. Please refresh and try again.' });
  }
}

export async function handleAdminRequest(request: Request, url: URL, env: AdminEnvironment) {
  const action = url.pathname.slice('/api/admin/'.length);
  if (
    ![
      'login',
      'logout',
      'session',
      'media',
      'gallery-remove',
      'gallery-restore',
      'about-video',
      'about-video-delete',
    ].includes(action)
  ) {
    return reply(404, { ok: false });
  }
  const method = action === 'session' ? 'GET' : 'POST';
  if (request.method !== method) return reply(405, { ok: false });
  if (method === 'POST' && request.headers.get('Origin') !== url.origin) return reply(403, { ok: false });

  if (action === 'logout') return reply(200, { ok: true }, sessionCookie('', 0));
  if (!env.ADMIN_USERNAME || !/^[0-9a-f]{64}$/.test(env.ADMIN_PASSWORD_HASH || '')
    || !/^[A-Za-z0-9_-]{43}$/.test(env.ADMIN_SESSION_SECRET || '') || !env.ADMIN_LOGIN_RATE_LIMITER) {
    return reply(503, { ok: false, error: 'Admin access is not configured.' });
  }
  try {
    const key = await signingKey(env.ADMIN_SESSION_SECRET!);
    if (action === 'login') return await login(request, env, key);
    if (!await verifyAdminSession(request, key)) return reply(401, { ok: false, error: 'Sign in again to continue.' });
    if (action === 'session') return reply(200, { ok: true });
    if (action === 'gallery-remove') return await removeGalleryMedia(request, env);
    if (action === 'gallery-restore') return await restoreGalleryMedia(request, env);
    if (action === 'about-video') return await uploadAboutHeroVideo(request, env);
    if (action === 'about-video-delete') return await deleteAboutHeroVideo(request, env);
    return await publishMedia(request, env);
  } catch {
    return reply(503, { ok: false, error: 'Admin service is temporarily unavailable.' });
  }
}

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  clearPublishedAboutHeroVideoInCache,
  getPublishedAboutHeroVideo,
  setPublishedAboutHeroVideoInCache,
  usePublishedMedia,
} from '../services/publishedMedia';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const FALLBACK_POSTER_URL = '/slitting-line-factory.png';

interface VideoStatus {
  type: 'success' | 'warning' | 'error';
  text: string;
}

interface UploadResponsePayload {
  ok?: boolean;
  id?: string;
  videoUrl?: string;
  title?: string;
  fileName?: string;
  sizeBytes?: number;
  replaced?: boolean;
  cleanupWarning?: string;
  error?: string;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function isLikelyMp4File(file: File): boolean {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (mime === 'video/mp4') return true;
  if (mime === '' && name.endsWith('.mp4')) return true;
  return false;
}

export function AdminAboutVideoManager({ onSessionExpired }: { onSessionExpired: () => void }) {
  const { items: publishedMedia, loaded, refresh } = usePublishedMedia();
  const activeVideo = getPublishedAboutHeroVideo(publishedMedia);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [uploadPhase, setUploadPhase] = useState<'uploading' | 'finalizing' | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState<VideoStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeXhrRef = useRef<XMLHttpRequest | null>(null);

  useEffect(() => {
    return () => {
      if (selectedPreviewUrl) {
        URL.revokeObjectURL(selectedPreviewUrl);
      }
    };
  }, [selectedPreviewUrl]);

  useEffect(() => {
    return () => {
      activeXhrRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!confirmDeleteOpen || deleting) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmDeleteOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeleteOpen, deleting]);

  function clearSelectedFile() {
    setSelectedFile(null);
    setSelectedPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleRefresh() {
    if (refreshing || uploading || deleting) return;
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setStatus(null);

    if (!file) {
      clearSelectedFile();
      return;
    }

    if (!isLikelyMp4File(file)) {
      clearSelectedFile();
      setStatus({
        type: 'error',
        text: 'Only MP4 video files (.mp4) are supported. Please select an MP4 file.',
      });
      return;
    }

    if (file.size <= 0) {
      clearSelectedFile();
      setStatus({
        type: 'error',
        text: 'The selected video file is empty. Choose a valid MP4 file.',
      });
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      clearSelectedFile();
      setStatus({
        type: 'error',
        text: `The selected video is ${formatFileSize(file.size)}, which exceeds the 50 MB upload limit. Compress the MP4 to 50 MB or smaller and try again.`,
      });
      return;
    }

    setSelectedFile(file);
    setSelectedPreviewUrl(URL.createObjectURL(file));
  }

  function uploadVideoWithProgress(file: File, expectedCurrentId: string): Promise<{
    status: number;
    payload: UploadResponsePayload | null;
  }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      activeXhrRef.current = xhr;

      xhr.open('POST', '/api/admin/about-video', true);
      xhr.setRequestHeader('Content-Type', 'video/mp4');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      xhr.setRequestHeader('X-Expected-Current-Id', expectedCurrentId);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
          setUploadPercent(pct);
          if (pct >= 100) {
            setUploadPhase('finalizing');
          }
        }
      };

      xhr.onload = () => {
        activeXhrRef.current = null;
        let payload: UploadResponsePayload | null = null;
        try {
          payload = JSON.parse(xhr.responseText) as UploadResponsePayload;
        } catch {
          payload = null;
        }
        resolve({ status: xhr.status, payload });
      };

      xhr.onerror = () => {
        activeXhrRef.current = null;
        reject(new Error('Network error during upload'));
      };

      xhr.onabort = () => {
        activeXhrRef.current = null;
        reject(new Error('Upload canceled'));
      };

      xhr.send(file);
    });
  }

  async function handleUploadOrReplace() {
    if (!selectedFile || uploading || deleting) return;

    setUploading(true);
    setUploadPercent(0);
    setUploadPhase('uploading');
    setStatus(null);

    const expectedCurrentId = activeVideo?.id ?? '';

    try {
      const { status: httpStatus, payload } = await uploadVideoWithProgress(
        selectedFile,
        expectedCurrentId
      );

      if (httpStatus === 401) {
        onSessionExpired();
        return;
      }

      if (httpStatus < 200 || httpStatus >= 300 || !payload?.ok || !payload.id || !payload.videoUrl) {
        if (httpStatus === 409) {
          await refresh();
        }
        setStatus({
          type: 'error',
          text:
            payload?.error ||
            'Could not publish this video. The current About Us hero video was not changed.',
        });
        return;
      }

      setPublishedAboutHeroVideoInCache({
        id: payload.id,
        section: 'about_hero_video',
        slot: 'primary',
        title: payload.title || 'About Shivansh Engineering Hero Video',
        altText: 'Shivansh Engineering precision metal processing line introduction video',
        imageUrl: payload.videoUrl,
        displayOrder: -2147483648,
        mimeType: 'video/mp4',
        sizeBytes: payload.sizeBytes ?? selectedFile.size,
        fileName: payload.fileName ?? selectedFile.name,
        uploadedAt: new Date().toISOString().slice(0, 10),
      });

      clearSelectedFile();
      await refresh();

      if (payload.cleanupWarning) {
        setStatus({
          type: 'warning',
          text: payload.cleanupWarning,
        });
      } else {
        setStatus({
          type: 'success',
          text: payload.replaced
            ? 'About Us hero video replaced and published live.'
            : 'About Us hero video uploaded and published live.',
        });
      }
    } catch {
      setStatus({
        type: 'error',
        text: 'Upload did not complete. The previous About Us hero video was kept active.',
      });
    } finally {
      setUploading(false);
      setUploadPercent(0);
      setUploadPhase(null);
    }
  }

  async function handleConfirmDelete() {
    if (!activeVideo || deleting || uploading) return;

    const targetId = activeVideo.id;
    setDeleting(true);
    setStatus(null);

    try {
      const response = await fetch('/api/admin/about-video-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: targetId }),
      });

      if (response.status === 401) {
        setConfirmDeleteOpen(false);
        onSessionExpired();
        return;
      }

      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        cleanupWarning?: string;
        error?: string;
      } | null;

      if (!response.ok || !result?.ok) {
        setConfirmDeleteOpen(false);
        if (response.status === 409) {
          await refresh();
        }
        setStatus({
          type: 'error',
          text: result?.error || 'Could not delete the About Us hero video.',
        });
        return;
      }

      clearPublishedAboutHeroVideoInCache(targetId);
      await refresh();
      setConfirmDeleteOpen(false);

      if (result.cleanupWarning) {
        setStatus({
          type: 'warning',
          text: result.cleanupWarning,
        });
      } else {
        setStatus({
          type: 'success',
          text: 'About Us hero video deleted. The About Us page now displays its fallback image.',
        });
      }
    } catch {
      setConfirmDeleteOpen(false);
      setStatus({
        type: 'error',
        text: 'Could not confirm video deletion. Please refresh and try again.',
      });
    } finally {
      setDeleting(false);
    }
  }

  const actionLabel = activeVideo ? 'Replace video' : 'Upload and publish';

  return (
    <section className="mb-8 rounded-2xl border border-border bg-ivory p-6 text-ink">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4 mb-6">
        <div>
          <h2 className="font-display text-2xl font-normal text-ink">
            About Us Hero Video
          </h2>
          <p className="text-sm text-ink/80 mt-0.5">
            Manage the single active hero video displayed on the public About Us page. Accepted format: MP4 (.mp4), up to 50 MB.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing || uploading || deleting}
          className="px-3.5 py-2 rounded-xl border border-border bg-canvas/60 hover:bg-canvas text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-sage ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
        </button>
      </div>

      {status && (
        <div
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`mb-6 rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
            status.type === 'error'
              ? 'border-terracotta bg-terracotta/10 text-ink'
              : status.type === 'warning'
                ? 'border-terracotta/70 bg-canvas text-ink'
                : 'border-sage bg-canvas text-ink'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-sage shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Current Published Video */}
        <div className="rounded-xl border border-border bg-canvas/55 p-4 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/75">
                Current published video
              </span>
              {activeVideo && (
                <button
                  type="button"
                  disabled={uploading || deleting}
                  onClick={() => {
                    setStatus(null);
                    setConfirmDeleteOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-terracotta/70 hover:bg-terracotta/15 text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                >
                  <Trash2 className="w-3.5 h-3.5 text-terracotta" aria-hidden="true" />
                  <span>Delete video</span>
                </button>
              )}
            </div>

            {!loaded && !activeVideo ? (
              <div className="aspect-video w-full rounded-lg border border-border bg-canvas flex items-center justify-center text-sm text-ink/70">
                Checking current video…
              </div>
            ) : activeVideo ? (
              <div className="space-y-2.5">
                <div className="aspect-video w-full rounded-lg overflow-hidden border border-border bg-[#182f37]">
                  <video
                    key={activeVideo.imageUrl}
                    src={activeVideo.imageUrl}
                    poster={FALLBACK_POSTER_URL}
                    controls
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/80 tabular-nums">
                  <span className="font-semibold text-ink">
                    {activeVideo.fileName || 'about-hero-video.mp4'}
                  </span>
                  {activeVideo.sizeBytes ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatFileSize(activeVideo.sizeBytes)}</span>
                    </>
                  ) : null}
                  {activeVideo.uploadedAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Published {activeVideo.uploadedAt}</span>
                    </>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="aspect-video w-full rounded-lg border border-dashed border-border-strong bg-canvas flex flex-col items-center justify-center gap-2 text-center px-4">
                  <Film className="w-8 h-8 text-ink/35" strokeWidth={1.5} aria-hidden="true" />
                  <p className="text-sm font-semibold text-ink">No video published</p>
                  <p className="text-xs text-ink/70 max-w-xs">
                    The About Us page is currently showing the slitting-line fallback image.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Select, Preview & Upload/Replace MP4 */}
        <div className="rounded-xl border border-border bg-canvas/55 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Select MP4 video (max 50 MB)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,.mp4"
                  disabled={uploading || deleting}
                  onChange={handleFileChange}
                  className="w-full rounded-xl border border-border-strong bg-ivory px-4 py-2.5 text-sm text-ink disabled:opacity-50"
                />
              </label>
            </div>

            {selectedFile && selectedPreviewUrl ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/75">
                    Selected file preview
                  </span>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={clearSelectedFile}
                    className="text-xs font-semibold text-ink underline decoration-terracotta cursor-pointer disabled:opacity-50"
                  >
                    Clear
                  </button>
                </div>

                <div className="aspect-video w-full rounded-lg overflow-hidden border border-border bg-[#182f37]">
                  <video
                    key={selectedPreviewUrl}
                    src={selectedPreviewUrl}
                    controls
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/80 tabular-nums">
                  <span className="font-semibold text-ink break-all">{selectedFile.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatFileSize(selectedFile.size)}</span>
                </div>
              </div>
            ) : (
              <div className="aspect-video w-full rounded-lg border border-dashed border-border-strong bg-canvas flex flex-col items-center justify-center gap-2 text-center px-4">
                <Upload className="w-7 h-7 text-ink/35" strokeWidth={1.5} aria-hidden="true" />
                <p className="text-xs text-ink/70 max-w-xs">
                  Choose an MP4 file from your computer to preview it here before publishing.
                </p>
              </div>
            )}

            {/* Upload Progress Bar */}
            {uploading && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-ink tabular-nums">
                  <span>
                    {uploadPhase === 'finalizing'
                      ? 'Finalizing & publishing video…'
                      : 'Uploading MP4 video…'}
                  </span>
                  <span>{uploadPercent}%</span>
                </div>
                <progress
                  value={uploadPercent}
                  max={100}
                  aria-label="Hero video upload progress"
                  className="w-full h-2 rounded-full overflow-hidden appearance-none bg-border [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-value]:bg-sage [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-all [&::-moz-progress-bar]:bg-sage [&::-moz-progress-bar]:rounded-full"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-ink/70">
              {activeVideo
                ? 'If replacement fails, the current published video stays live.'
                : 'Uploaded to a unique storage path so visitors see the latest video.'}
            </p>
            <button
              type="button"
              disabled={!selectedFile || uploading || deleting}
              onClick={handleUploadOrReplace}
              className="rounded-xl bg-ink hover:bg-ink-hover disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-ivory transition-colors duration-150 cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{uploading ? 'Uploading…' : actionLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {confirmDeleteOpen && activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-video-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70"
          onClick={() => {
            if (!deleting) setConfirmDeleteOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-ivory border border-border-strong shadow-card-elevated p-6 text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-3">
              <h3
                id="about-video-delete-title"
                className="font-display font-normal text-2xl text-ink"
              >
                Delete About Us hero video?
              </h3>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                aria-label="Cancel deletion"
                className="p-1.5 rounded-lg text-ink hover:bg-canvas transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-ink leading-relaxed mb-6">
              Deleting <strong className="font-semibold">{activeVideo.fileName || 'the current hero video'}</strong> will remove it from storage and switch the public About Us page back to its fallback slitting-line image.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-border-strong bg-ivory hover:bg-canvas text-xs sm:text-sm font-semibold text-ink transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2.5 rounded-xl bg-terracotta/20 border border-terracotta hover:bg-terracotta/30 text-xs sm:text-sm font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4 text-terracotta" aria-hidden="true" />
                <span>{deleting ? 'Deleting…' : 'Delete video'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

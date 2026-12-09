import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Cog, Image as ImageIcon } from 'lucide-react';
import { PROCESSING_LINES } from '../data/processingLinesData';
import { FACILITIES_MACHINES } from '../data/facilitiesData';
import { EQUIPMENTS_LIST } from '../pages/EquipmentsPage';
import {
  getPublishedFacilityImage,
  normalizeMediaSlot,
  prependPublishedMediaItem,
  usePublishedMedia,
  type PublishedMediaSection,
} from '../services/publishedMedia';

const inputClass = 'w-full rounded-xl border border-border-strong bg-ivory px-4 py-3 text-ink';

type PublishDestination = 'gallery' | 'homepage_hero' | 'processing_line' | 'equipment' | 'facilities';

interface PublishStatus {
  type: 'success' | 'error';
  text: string;
}

export function AdminMediaPublisher({ onSessionExpired }: { onSessionExpired: () => void }) {
  const { items: publishedMedia } = usePublishedMedia();
  const [section, setSection] = useState<PublishDestination>('gallery');
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>(FACILITIES_MACHINES[0].id);
  const [title, setTitle] = useState<string>('');
  const [altText, setAltText] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [failedCurrentUrl, setFailedCurrentUrl] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<PublishStatus | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedFacility =
    FACILITIES_MACHINES.find((machine) => machine.id === selectedFacilityId) || FACILITIES_MACHINES[0];
  const currentFacilityMedia =
    section === 'facilities' ? getPublishedFacilityImage(publishedMedia, selectedFacility.id) : null;
  const currentFacilityImageUrl =
    currentFacilityMedia?.imageUrl || selectedFacility.defaultImageUrl || '';
  const showCurrentFacilityPhoto = Boolean(
    currentFacilityImageUrl && !failedCurrentUrl[currentFacilityImageUrl]
  );

  // Clean up object URLs on change or unmount
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function clearFileSelection() {
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleSectionChange(nextSection: PublishDestination) {
    setSection(nextSection);
    setStatus(null);
    if (nextSection === 'facilities') {
      const machine =
        FACILITIES_MACHINES.find((item) => item.id === selectedFacilityId) || FACILITIES_MACHINES[0];
      setTitle(machine.name);
      setAltText('');
    } else {
      setTitle('');
      setAltText('');
      setCategory('');
    }
  }

  function handleFacilityChange(nextId: string) {
    setSelectedFacilityId(nextId);
    setStatus(null);
    const machine = FACILITIES_MACHINES.find((item) => item.id === nextId);
    if (machine) {
      setTitle(machine.name);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setStatus(null);
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const submittedTitle = String(data.get('title') ?? '').trim();
    const submittedAltText = String(data.get('altText') ?? '').trim();
    const submittedSlot = String(data.get('slot') ?? '').trim() || null;
    const submittedCategory = String(data.get('category') ?? '').trim();

    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch('/api/admin/media', { method: 'POST', body: data });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        id?: string;
        imageUrl?: string;
        slot?: string | null;
        error?: string;
      } | null;

      if (!response.ok || !result?.ok) {
        setStatus({
          type: 'error',
          text: result?.error || 'Could not publish this image. The current photo was not changed.',
        });
        return;
      }

      if (result.id && result.imageUrl) {
        prependPublishedMediaItem({
          id: result.id,
          section: section as PublishedMediaSection,
          slot: result.slot ?? submittedSlot,
          title: submittedTitle,
          altText: submittedAltText || submittedTitle,
          imageUrl: result.imageUrl,
          displayOrder:
            section === 'processing_line' ||
            section === 'equipment' ||
            section === 'facilities' ||
            section === 'homepage_hero'
              ? -2147483648
              : 0,
          ...(section === 'gallery' &&
          (submittedCategory === 'processing-line' ||
            submittedCategory === 'equipment' ||
            submittedCategory === 'installation')
            ? { category: submittedCategory }
            : {}),
          uploadedAt: new Date().toISOString().slice(0, 10),
        });
      }

      clearFileSelection();
      if (section === 'facilities') {
        setTitle(selectedFacility.name);
        setAltText('');
        setStatus({
          type: 'success',
          text: `Photo published for ${selectedFacility.adminLabel}. Allow up to a minute for public visitors to see the refreshed image.`,
        });
      } else {
        setTitle('');
        setAltText('');
        setCategory('');
        setStatus({
          type: 'success',
          text: 'Photo published. Allow up to a minute for the public page to refresh.',
        });
      }
    } catch {
      setStatus({
        type: 'error',
        text: 'Could not confirm publication. Check the public page before retrying.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-8 rounded-2xl border border-border bg-ivory p-6 text-ink">
      <h2 className="mb-2 font-display text-2xl">Publish a website photo</h2>
      <p className="mb-5 text-sm">Upload a JPEG, PNG, or WebP image up to 5 MB from your laptop.</p>
      <form onSubmit={publish}>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">
            <span>Destination</span>
            <select
              name="section"
              value={section}
              onChange={(event) => handleSectionChange(event.target.value as PublishDestination)}
              className={inputClass}
            >
              <option value="gallery">Gallery</option>
              <option value="homepage_hero">Homepage hero</option>
              <option value="processing_line">Processing line</option>
              <option value="equipment">Equipment</option>
              <option value="facilities">Facilities</option>
            </select>
          </label>

          {section === 'processing_line' && (
            <label className="space-y-1.5 text-sm font-medium">
              <span>Processing line</span>
              <select key={section} name="slot" className={inputClass}>
                {PROCESSING_LINES.map((line) => (
                  <option key={line.slug} value={normalizeMediaSlot(line.slug)}>
                    {line.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {section === 'equipment' && (
            <label className="space-y-1.5 text-sm font-medium">
              <span>Equipment</span>
              <select key={section} name="slot" className={inputClass}>
                {EQUIPMENTS_LIST.map((name) => (
                  <option key={name} value={normalizeMediaSlot(name)}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {section === 'facilities' && (
            <label className="space-y-1.5 text-sm font-medium">
              <span>Machine</span>
              <select
                key={section}
                name="slot"
                value={selectedFacilityId}
                onChange={(event) => handleFacilityChange(event.target.value)}
                className={inputClass}
              >
                {FACILITIES_MACHINES.map((machine) => (
                  <option key={machine.id} value={machine.id}>
                    {machine.adminLabel}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1.5 text-sm font-medium">
            <span>{section === 'gallery' ? 'Image Name' : 'Title'}</span>
            <input
              name="title"
              required
              maxLength={160}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={inputClass}
            />
          </label>

          {section !== 'gallery' && (
            <label className="space-y-1.5 text-sm font-medium">
              <span>Alternative text</span>
              <input
                name="altText"
                maxLength={240}
                value={altText}
                onChange={(event) => setAltText(event.target.value)}
                placeholder={section === 'facilities' ? selectedFacility.name : ''}
                className={inputClass}
              />
            </label>
          )}

          {section === 'gallery' && (
            <label className="space-y-1.5 text-sm font-medium">
              <span>Category (optional)</span>
              <select
                name="category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={inputClass}
              >
                <option value="">None (All gallery only)</option>
                <option value="processing-line">Processing line</option>
                <option value="equipment">Equipment</option>
                <option value="installation">Installation</option>
              </select>
            </label>
          )}

          <label className="space-y-1.5 text-sm font-medium">
            <span>Photo</span>
            <input
              ref={fileInputRef}
              name="image"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className={inputClass}
            />
          </label>

          {/* Facilities Current vs Selected Photo Preview */}
          {section === 'facilities' && (
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="rounded-xl border border-border bg-canvas/60 p-3.5">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/75 mb-2">
                  Current published photo
                </div>
                <div className="w-full aspect-[4/3] rounded-lg border border-border bg-canvas p-2 flex items-center justify-center overflow-hidden">
                  {showCurrentFacilityPhoto ? (
                    <img
                      src={currentFacilityImageUrl}
                      alt={currentFacilityMedia?.altText || selectedFacility.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedCurrentUrl((prev) => ({ ...prev, [currentFacilityImageUrl]: true }))
                      }
                      className="w-full h-full object-contain object-center"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1.5 text-ink/40 text-xs text-center px-2">
                      <Cog className="w-7 h-7" strokeWidth={1.5} aria-hidden="true" />
                      <span>No photo published yet</span>
                    </div>
                  )}
                </div>
                <div className="mt-2 text-xs text-ink/75 truncate">{selectedFacility.adminLabel}</div>
              </div>

              <div className="rounded-xl border border-border bg-canvas/60 p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/75">
                    New photo preview
                  </span>
                  {previewUrl && (
                    <button
                      type="button"
                      onClick={clearFileSelection}
                      className="text-xs font-semibold text-ink underline decoration-terracotta"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="w-full aspect-[4/3] rounded-lg border border-dashed border-border-strong bg-canvas p-2 flex items-center justify-center overflow-hidden">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Selected upload preview"
                      className="w-full h-full object-contain object-center"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1.5 text-ink/45 text-xs text-center px-3">
                      <ImageIcon className="w-7 h-7" strokeWidth={1.5} aria-hidden="true" />
                      <span>Select a photo to preview before publishing</span>
                    </div>
                  )}
                </div>
                <div className="mt-2 text-xs text-ink/70">
                  The current photo stays live until publication succeeds.
                </div>
              </div>
            </div>
          )}

          {/* Selected photo preview for non-facilities destinations */}
          {section !== 'facilities' && previewUrl && (
            <div className="sm:col-span-2 rounded-xl border border-border bg-canvas/60 p-3.5 max-w-sm">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/75">
                  Selected photo preview
                </span>
                <button
                  type="button"
                  onClick={clearFileSelection}
                  className="text-xs font-semibold text-ink underline decoration-terracotta"
                >
                  Clear
                </button>
              </div>
              <div className="w-full aspect-[4/3] rounded-lg border border-border bg-canvas p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={previewUrl}
                  alt="Selected upload preview"
                  className="w-full h-full object-contain object-center"
                />
              </div>
            </div>
          )}

          <div className="sm:col-span-2 pt-1">
            <button
              type="submit"
              className="rounded-xl bg-ink hover:bg-ink-hover disabled:opacity-50 px-5 py-3 text-sm font-semibold text-ivory transition-colors duration-150 cursor-pointer"
            >
              {busy
                ? 'Publishing…'
                : section === 'facilities' && showCurrentFacilityPhoto
                  ? 'Replace facility photo'
                  : 'Publish photo'}
            </button>
          </div>
        </fieldset>
      </form>

      {status && (
        <div
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
            status.type === 'error'
              ? 'border-terracotta bg-terracotta/10 text-ink'
              : 'border-sage bg-canvas text-ink'
          }`}
        >
          {status.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-sage shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </section>
  );
}


import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  getAdminGalleryEntries,
  hideBundledGalleryItemInCache,
  hideProductGalleryItemInCache,
  removePublishedGalleryItemFromCache,
  restoreProductGalleryItemInCache,
  usePublishedMedia,
  type PublishedGalleryPhoto,
} from '../services/publishedMedia';

interface GalleryStatus {
  type: 'success' | 'error';
  text: string;
}

function getProductSourceLabel(photo: PublishedGalleryPhoto): string {
  const kindLabel = photo.productKind === 'processing-line' ? 'Processing Line' : 'Equipment';
  const suffix = photo.isDefaultFallback ? ' · Default photo' : '';
  return `${kindLabel} · ${photo.productName || photo.title}${suffix}`;
}

export function AdminGalleryManager({ onSessionExpired }: { onSessionExpired: () => void }) {
  const {
    items: publishedMedia,
    hiddenBundledGalleryIds,
    hiddenProductGalleryIds,
    loaded,
    refresh,
  } = usePublishedMedia();
  const { standalone, visibleProducts, hiddenProducts } = getAdminGalleryEntries(
    publishedMedia,
    hiddenBundledGalleryIds,
    hiddenProductGalleryIds
  );

  const [confirmTarget, setConfirmTarget] = useState<PublishedGalleryPhoto | null>(null);
  const [removing, setRemoving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState<GalleryStatus | null>(null);

  useEffect(() => {
    if (!confirmTarget || removing) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmTarget(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmTarget, removing]);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }

  async function confirmRemoveOrHide() {
    if (!confirmTarget || removing) return;
    const target = confirmTarget;
    const source = target.source;
    const isProduct = source === 'product';

    setRemoving(true);
    setStatus(null);
    try {
      const response = await fetch('/api/admin/gallery-remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: target.id, source }),
      });

      if (response.status === 401) {
        setConfirmTarget(null);
        onSessionExpired();
        return;
      }

      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !result?.ok) {
        setConfirmTarget(null);
        setStatus({
          type: 'error',
          text:
            result?.error ||
            (isProduct
              ? `Could not hide “${target.title}” from the Gallery.`
              : `Could not remove “${target.title}” from the Gallery.`),
        });
        return;
      }

      if (source === 'uploaded') {
        removePublishedGalleryItemFromCache(target.id);
      } else if (source === 'bundled') {
        hideBundledGalleryItemInCache(target.id);
      } else {
        hideProductGalleryItemInCache(target.id);
      }

      await refresh();
      setConfirmTarget(null);
      setStatus({
        type: 'success',
        text: isProduct
          ? `Hid “${target.title}” from the public Gallery. It remains visible on its product page.`
          : `Removed “${target.title}” from the public Gallery.`,
      });
    } catch {
      setConfirmTarget(null);
      setStatus({
        type: 'error',
        text: isProduct
          ? `Could not confirm hiding “${target.title}”. Please refresh and try again.`
          : `Could not confirm removal of “${target.title}”. Please refresh and try again.`,
      });
    } finally {
      setRemoving(false);
    }
  }

  async function handleRestoreProduct(photo: PublishedGalleryPhoto) {
    if (restoringId) return;
    setRestoringId(photo.id);
    setStatus(null);
    try {
      const response = await fetch('/api/admin/gallery-restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: photo.id }),
      });

      if (response.status === 401) {
        onSessionExpired();
        return;
      }

      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !result?.ok) {
        setStatus({
          type: 'error',
          text: result?.error || `Could not restore “${photo.title}” to the Gallery.`,
        });
        return;
      }

      restoreProductGalleryItemInCache(photo.id);
      await refresh();
      setStatus({
        type: 'success',
        text: `Restored “${photo.title}” to the public Gallery.`,
      });
    } catch {
      setStatus({
        type: 'error',
        text: `Could not confirm restoring “${photo.title}”. Please refresh and try again.`,
      });
    } finally {
      setRestoringId(null);
    }
  }

  const totalVisibleEntries = standalone.length + visibleProducts.length;
  const isProductModal = confirmTarget?.source === 'product';

  return (
    <section className="rounded-2xl border border-border bg-ivory p-6 text-ink space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="font-display text-2xl font-normal text-ink">
            Public Gallery Management ({totalVisibleEntries})
          </h2>
          <p className="text-sm text-ink/80 mt-0.5">
            Standalone Gallery uploads can be deleted from the Gallery. Product photos from Processing Lines and Equipments are included automatically and can be hidden or restored without affecting their product pages.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="px-3.5 py-2 rounded-xl border border-border bg-canvas/60 hover:bg-canvas text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-sage ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing…' : 'Refresh list'}</span>
        </button>
      </div>

      {status && (
        <div
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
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

      {!loaded && totalVisibleEntries === 0 && hiddenProducts.length === 0 ? (
        <div className="py-10 text-center text-sm text-ink/70">Loading gallery photos…</div>
      ) : (
        <>
          {/* Section 1: Standalone Gallery Photos */}
          <div>
            <div className="mb-4">
              <h3 className="text-base font-semibold text-ink">
                Standalone Gallery Photos ({standalone.length})
              </h3>
              <p className="text-xs text-ink/75 mt-0.5">
                Photos uploaded directly to the Gallery. Deleting removes them from the public Gallery while keeping source files available.
              </p>
            </div>

            {standalone.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink/70 rounded-xl border border-dashed border-border bg-canvas/50">
                No standalone Gallery photos are currently published.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {standalone.map((photo) => (
                  <div
                    key={`${photo.source}-${photo.id}`}
                    className="rounded-2xl border border-border bg-canvas/50 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-full aspect-[4/3] bg-canvas border-b border-border p-2.5 flex items-center justify-center overflow-hidden">
                        <img
                          src={photo.imageUrl}
                          alt={photo.altText || photo.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.currentTarget;
                            const fallback = `${window.location.origin}/slitting-line-factory.png`;
                            if (target.src !== fallback) {
                              target.src = '/slitting-line-factory.png';
                            }
                          }}
                          className="w-full h-full object-contain object-center"
                        />
                      </div>
                      <div className="px-4 py-3">
                        <h4 className="text-sm font-semibold text-ink leading-snug break-words">
                          {photo.title}
                        </h4>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-ivory border-t border-border flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setStatus(null);
                          setConfirmTarget(photo);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-terracotta/70 hover:bg-terracotta/15 text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-terracotta" aria-hidden="true" />
                        <span>Delete from Gallery</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 2: Product Photos Automatically Included in Gallery */}
          <div className="pt-6 border-t border-border">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-ink">
                Product Photos in Gallery ({visibleProducts.length})
              </h3>
              <p className="text-xs text-ink/75 mt-0.5">
                Photos currently displayed on Processing Lines and Equipments pages. Hiding a photo removes it from the Gallery only—it remains live on its product page.
              </p>
            </div>

            {visibleProducts.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink/70 rounded-xl border border-dashed border-border bg-canvas/50">
                No product photos are currently shown in the public Gallery.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleProducts.map((photo) => (
                  <div
                    key={photo.id}
                    className="rounded-2xl border border-border bg-canvas/50 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-full aspect-[4/3] bg-canvas border-b border-border p-2.5 flex items-center justify-center overflow-hidden">
                        <img
                          src={photo.imageUrl}
                          alt={photo.altText || photo.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.currentTarget;
                            const fallback = `${window.location.origin}/slitting-line-factory.png`;
                            if (target.src !== fallback) {
                              target.src = '/slitting-line-factory.png';
                            }
                          }}
                          className="w-full h-full object-contain object-center"
                        />
                      </div>
                      <div className="px-4 py-3 space-y-1">
                        <h4 className="text-sm font-semibold text-ink leading-snug break-words">
                          {photo.title}
                        </h4>
                        <p className="text-xs text-ink/70 leading-snug">
                          {getProductSourceLabel(photo)}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-ivory border-t border-border flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setStatus(null);
                          setConfirmTarget(photo);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-border-strong hover:bg-canvas text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      >
                        <EyeOff className="w-3.5 h-3.5 text-sage" aria-hidden="true" />
                        <span>Hide from Gallery</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 3: Hidden Product Photos (Restore) */}
          {hiddenProducts.length > 0 && (
            <div className="pt-6 border-t border-border">
              <div className="mb-4">
                <h3 className="text-base font-semibold text-ink">
                  Hidden from Gallery ({hiddenProducts.length})
                </h3>
                <p className="text-xs text-ink/75 mt-0.5">
                  These product photos are hidden on the public Gallery page while remaining visible on their product pages.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {hiddenProducts.map((photo) => {
                  const isRestoring = restoringId === photo.id;
                  return (
                    <div
                      key={photo.id}
                      className="rounded-2xl border border-dashed border-border-strong bg-canvas/35 overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="w-full aspect-[4/3] bg-canvas border-b border-border p-2.5 flex items-center justify-center overflow-hidden opacity-75">
                          <img
                            src={photo.imageUrl}
                            alt={photo.altText || photo.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget;
                              const fallback = `${window.location.origin}/slitting-line-factory.png`;
                              if (target.src !== fallback) {
                                target.src = '/slitting-line-factory.png';
                              }
                            }}
                            className="w-full h-full object-contain object-center"
                          />
                        </div>
                        <div className="px-4 py-3 space-y-1">
                          <h4 className="text-sm font-semibold text-ink leading-snug break-words">
                            {photo.title}
                          </h4>
                          <p className="text-xs text-ink/70 leading-snug">
                            {getProductSourceLabel(photo)}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 py-3 bg-ivory border-t border-border flex items-center justify-end">
                        <button
                          type="button"
                          disabled={Boolean(restoringId)}
                          onClick={() => handleRestoreProduct(photo)}
                          className="px-3 py-1.5 rounded-lg border border-sage hover:bg-sage/15 text-xs font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-sage" aria-hidden="true" />
                          <span>{isRestoring ? 'Restoring…' : 'Restore to Gallery'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Confirmation Dialog */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70"
          onClick={() => {
            if (!removing) setConfirmTarget(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-ivory border border-border-strong shadow-card-elevated p-6 text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-3">
              <h3
                id="gallery-delete-dialog-title"
                className="font-display font-normal text-2xl text-ink"
              >
                {isProductModal ? 'Hide from Gallery?' : 'Delete from Gallery?'}
              </h3>
              <button
                type="button"
                disabled={removing}
                onClick={() => setConfirmTarget(null)}
                aria-label="Cancel action"
                className="p-1.5 rounded-lg text-ink hover:bg-canvas transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isProductModal ? (
              <p className="text-sm text-ink leading-relaxed mb-6">
                Hide <strong className="font-semibold">“{confirmTarget.title}”</strong> from the public Gallery page? It will remain visible on its{' '}
                {confirmTarget.productKind === 'processing-line' ? 'Processing Lines' : 'Equipments'} page, and you can restore it to the Gallery anytime.
              </p>
            ) : (
              <p className="text-sm text-ink leading-relaxed mb-6">
                Remove <strong className="font-semibold">“{confirmTarget.title}”</strong> from the public Gallery page? The source image file will remain available.
              </p>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={removing}
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-border-strong bg-ivory hover:bg-canvas text-xs sm:text-sm font-semibold text-ink transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={confirmRemoveOrHide}
                className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold text-ink transition-colors duration-150 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  isProductModal
                    ? 'bg-canvas border-border-strong hover:bg-ivory'
                    : 'bg-terracotta/20 border-terracotta hover:bg-terracotta/30'
                }`}
              >
                {isProductModal ? (
                  <>
                    <EyeOff className="w-4 h-4 text-sage" aria-hidden="true" />
                    <span>{removing ? 'Hiding…' : 'Hide from Gallery'}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 text-terracotta" aria-hidden="true" />
                    <span>{removing ? 'Removing…' : 'Delete from Gallery'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

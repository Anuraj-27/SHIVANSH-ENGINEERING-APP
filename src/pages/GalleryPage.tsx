import React, { useState, useEffect } from 'react';
import { X, Eye } from 'lucide-react';
import {
  usePublishedMedia,
  getVisibleGalleryPhotos,
  type GalleryFilterCategory,
  type PublishedGalleryPhoto,
} from '../services/publishedMedia';

type GalleryFilter = 'all' | GalleryFilterCategory;

const GALLERY_FILTERS: { key: GalleryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'processing-line', label: 'Processing Lines' },
  { key: 'equipment', label: 'Equipments' },
];

export const GalleryPage: React.FC = () => {
  const { items: publishedMedia, hiddenBundledGalleryIds, hiddenProductGalleryIds } =
    usePublishedMedia();
  const galleryItems = getVisibleGalleryPhotos(
    publishedMedia,
    hiddenBundledGalleryIds,
    hiddenProductGalleryIds
  );

  const [activeFilter, setActiveFilter] = useState<GalleryFilter>('all');
  const [selectedPhoto, setSelectedPhoto] = useState<PublishedGalleryPhoto | null>(null);

  const filteredItems =
    activeFilter === 'all'
      ? galleryItems
      : galleryItems.filter((item) => item.categories.includes(activeFilter));

  useEffect(() => {
    if (!selectedPhoto) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedPhoto(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedPhoto]);

  return (
    <div className="bg-canvas min-h-[80vh] py-10 sm:py-12 border-b border-border relative font-sans">
      <div className="blueprint-watermark" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <h1 className="sr-only">Gallery</h1>

        {/* Category Filters */}
        <div
          role="group"
          aria-label="Filter gallery photos"
          className="flex flex-wrap items-center justify-center gap-2.5 mb-8"
        >
          {GALLERY_FILTERS.map((filter) => {
            const isActive = activeFilter === filter.key;
            return (
              <button
                key={filter.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveFilter(filter.key)}
                className={`px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  isActive
                    ? 'bg-ink text-ivory border-ink shadow-soft-diffused'
                    : 'bg-ivory text-ink border-border hover:border-sage'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        {/* Gallery Grid */}
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedPhoto(item)}
                className="bg-ivory rounded-2xl border border-border overflow-hidden shadow-soft-diffused hover:border-sage hover:shadow-card-elevated transition-[border-color,box-shadow] duration-200 cursor-pointer group flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              >
                <div className="relative w-full aspect-[16/10] bg-canvas overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.altText || item.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      const fallback = `${window.location.origin}/slitting-line-factory.png`;
                      if (target.src !== fallback) {
                        target.src = '/slitting-line-factory.png';
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
                    <span className="px-3.5 py-2 bg-ivory text-ink border border-border font-semibold text-xs rounded-xl shadow-soft-diffused flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-sage" />
                      <span>View Photo</span>
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <span className="block text-base font-semibold text-ink leading-snug break-words">
                    {item.title}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="py-20 text-center text-sm text-ink/70">
            No gallery photos available for this category right now.
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedPhoto.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="relative w-full max-w-4xl bg-ivory rounded-2xl shadow-card-elevated border border-border-strong overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-border bg-canvas">
              <h3 className="font-display font-normal text-lg sm:text-2xl text-ink break-words">
                {selectedPhoto.title}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="p-1.5 text-ink hover:bg-ivory border border-transparent hover:border-border rounded-xl transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                aria-label="Close photo preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 bg-ivory">
              <div className="flex items-center justify-center bg-ink rounded-xl overflow-hidden border border-border max-h-[75vh]">
                <img
                  src={selectedPhoto.imageUrl}
                  alt={selectedPhoto.altText || selectedPhoto.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    const fallback = `${window.location.origin}/slitting-line-factory.png`;
                    if (target.src !== fallback) {
                      target.src = '/slitting-line-factory.png';
                    }
                  }}
                  className="max-w-full max-h-[75vh] w-auto h-auto object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

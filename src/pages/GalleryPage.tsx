import React, { useState, useEffect } from 'react';
import { Image as ImageIcon, X, Eye } from 'lucide-react';
import { DEFAULT_GALLERY } from '../services/mediaStore';
import {
  usePublishedMedia,
  getPublishedGalleryPhotos,
  PublishedGalleryPhoto,
} from '../services/publishedMedia';
import { useRouter } from '../router/Router';

export const GalleryPage: React.FC = () => {
  const { navigate } = useRouter();
  const { items: publishedMedia } = usePublishedMedia();
  const publishedGallery = getPublishedGalleryPhotos(publishedMedia);
  const galleryItems: PublishedGalleryPhoto[] =
    [...publishedGallery, ...DEFAULT_GALLERY];

  const [activeTab, setActiveTab] = useState<'all' | 'processing-line' | 'equipment'>('all');
  const [selectedPhoto, setSelectedPhoto] = useState<PublishedGalleryPhoto | null>(null);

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

  const filteredItems =
    activeTab === 'all'
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeTab);

  return (
    <div className="bg-canvas min-h-[80vh] py-16 border-b border-border relative font-sans">
      <div className="blueprint-watermark" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Page Header */}
        <div className="border-b border-border pb-8 mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-sans font-semibold uppercase tracking-[0.1em] text-ink mb-2">
              <ImageIcon className="w-4 h-4 text-sage" />
              FIELD INSTALLATIONS &amp; WORKSHOP MACHINERY
            </div>
            <h1 className="font-display font-normal text-4xl sm:text-5xl text-ink tracking-normal">
              Gallery
            </h1>
          </div>

          {/* Interactive filter tabs */}
          <div className="inline-flex p-1 bg-ivory border border-border rounded-xl self-start md:self-end">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors duration-150 ${
                activeTab === 'all'
                  ? 'bg-ink text-ivory'
                  : 'text-ink hover:bg-canvas'
              }`}
            >
              All ({galleryItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('processing-line')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors duration-150 ${
                activeTab === 'processing-line'
                  ? 'bg-ink text-ivory'
                  : 'text-ink hover:bg-canvas'
              }`}
            >
              Processing Lines
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('equipment')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors duration-150 ${
                activeTab === 'equipment'
                  ? 'bg-ink text-ivory'
                  : 'text-ink hover:bg-canvas'
              }`}
            >
              Equipments
            </button>
          </div>
        </div>

        {/* Section Title */}
        <div className="border-b border-border pb-3 mb-8 flex items-center justify-between gap-4">
          <h2 className="font-display font-normal text-2xl sm:text-3xl text-ink tracking-normal">
            Commissioned Field Installations &amp; OEM Machinery
          </h2>
          <span className="text-xs font-sans font-medium tabular-nums text-ink shrink-0">
            {filteredItems.length} Photographs on file
          </span>
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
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
                <h3 className="text-base font-semibold text-ink leading-snug break-words">
                  {item.title}
                </h3>
              </div>
            </button>
          ))}
        </div>

        {/* Bottom Action */}
        <div className="p-8 rounded-2xl border border-border bg-ivory shadow-soft-diffused flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-display font-normal text-xl sm:text-2xl text-ink">
              Installation GA Drawings &amp; Plant Layouts
            </h3>
            <div className="text-xs font-sans font-semibold text-ink uppercase tracking-[0.1em] mt-1">
              General Arrangement (GA) Engineering Drawings Available
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-7 py-3 text-xs sm:text-sm font-semibold text-ivory bg-ink hover:bg-ink-hover rounded-xl transition-colors duration-150 shadow-soft-diffused whitespace-nowrap"
          >
            Contact Engineering Team
          </button>
        </div>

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

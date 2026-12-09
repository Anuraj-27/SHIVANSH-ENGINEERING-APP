import React, { useEffect, useState } from 'react';
import { Cog, ArrowRight, X } from 'lucide-react';
import { useRouter } from '../router/Router';
import { usePublishedMedia, getPublishedEquipmentImage } from '../services/publishedMedia';

export const EQUIPMENTS_LIST = [
  'Sink Roll Scraper',
  'Stitcher Unit',
  'Air Knife Box',
  'Mill Mandrel Drum',
  'Molten Metal Pump',
  'Edge Trimmer Unit',
  'Uncoiler Mandrels Drum',
  'Recoiler Mandrel Drum',
  'Steering Unit',
  'Stabilizer Roll Scraper Unit',
  'Hole Punch Machine',
  'Hot Air Dryer',
  'Coil Car',
  'Hot Bridle Roll',
  'Logo Marker',
  'Brushing Units',
  'Belt Wrapper Unit',
  'Bridle Roll Unit',
  'Slitter Head',
  'Shearing Machine',
  'Scrap Baller',
  'Turn Style',
  'Obb Support',
  'Squeeze Roll',
  'Vertical Accumulator',
  'Coil Transfer Car',
  'Leveller Unit',
  'Hydraulics Power Packs',
  'Coil Handling Equipment’s',
  'Floor Coil Car',
];

interface EquipmentLightboxItem {
  name: string;
  imageUrl: string;
  alt: string;
}

export const EquipmentsPage: React.FC = () => {
  const { navigate } = useRouter();
  const { items: publishedMedia } = usePublishedMedia();
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});
  const [lightboxItem, setLightboxItem] = useState<EquipmentLightboxItem | null>(null);

  useEffect(() => {
    if (!lightboxItem) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxItem(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [lightboxItem]);

  const handleImageError = (imageUrl: string) => {
    setFailedImageUrls((prev) => (prev[imageUrl] ? prev : { ...prev, [imageUrl]: true }));
  };

  return (
    <div className="bg-canvas min-h-[80vh] py-16 border-b border-border relative font-sans">
      <div className="blueprint-watermark" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Page Header */}
        <div className="border-b border-border pb-8 mb-12 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-sans font-semibold uppercase tracking-[0.1em] text-ink mb-2">
              <Cog className="w-4 h-4 text-sage" />
              PRODUCT DIVISION · OEM HARDWARE
            </div>
            <h1 className="font-display font-normal text-3xl sm:text-4xl text-ink tracking-normal">
              Equipments
            </h1>
          </div>

          <div className="text-xs font-sans text-ink font-semibold uppercase tracking-[0.1em]">
            TOTAL {EQUIPMENTS_LIST.length} HEAVY MACHINERY &amp; AUXILIARY UNITS
          </div>
        </div>

        {/* Section Heading */}
        <div className="text-center max-w-4xl mx-auto mb-10">
          <h2 className="font-display font-normal text-xl sm:text-2xl text-ink tracking-normal leading-snug">
            Specialized Machinery &amp; Auxiliary Units for Metal Rolling Industry
          </h2>
        </div>

        {/* 4 Items Per Row Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 mb-16">
          {EQUIPMENTS_LIST.map((name, idx) => {
            const publishedPhoto = getPublishedEquipmentImage(publishedMedia, name);
            const showPhoto = Boolean(publishedPhoto && !failedImageUrls[publishedPhoto.imageUrl]);
            const imageAlt = publishedPhoto?.altText?.trim() || name;

            return (
              <article
                key={name}
                className="bg-ivory rounded-2xl border border-border p-4 sm:p-5 flex flex-col text-center shadow-soft-diffused overflow-hidden"
              >
                <div className="flex items-center justify-end mb-2">
                  <span className="text-[11px] font-sans font-medium tabular-nums text-ink/70">
                    #{String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="w-full aspect-[4/3] rounded-xl border border-border bg-canvas p-2.5 sm:p-3 flex items-center justify-center overflow-hidden mb-3.5">
                  {showPhoto && publishedPhoto ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxItem({
                          name,
                          imageUrl: publishedPhoto.imageUrl,
                          alt: imageAlt,
                        })
                      }
                      aria-label={`View full image of ${name}`}
                      className="w-full h-full flex items-center justify-center cursor-zoom-in rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    >
                      <img
                        src={publishedPhoto.imageUrl}
                        alt={imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() => handleImageError(publishedPhoto.imageUrl)}
                        className="w-full h-full object-contain object-center"
                      />
                    </button>
                  ) : (
                    <Cog className="w-8 h-8 text-ink/20" aria-hidden="true" />
                  )}
                </div>

                <div className="flex-1 flex items-center justify-center px-1">
                  <h3 className="text-sm sm:text-base font-semibold text-ink leading-snug font-sans">
                    {name}
                  </h3>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom Consultation & Action Bar */}
        <div className="pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-display font-normal text-xl sm:text-2xl text-ink">
              Custom Technical Specs &amp; Engineering Drawings
            </h3>
            <div className="text-xs font-sans font-semibold text-ink uppercase tracking-[0.1em] mt-1">
              Manufactured as per International Tolerances &amp; Plant Layouts
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-7 py-3 text-xs sm:text-sm font-semibold text-ivory bg-ink hover:bg-ink-hover rounded-xl transition-colors duration-150 shadow-soft-diffused flex items-center gap-2 font-sans whitespace-nowrap cursor-pointer"
          >
            <span>Request Equipment Quote</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>

      {/* Full-Image Lightbox */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Full image of ${lightboxItem.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-ink/85"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative w-full max-w-5xl max-h-[92vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close full image preview"
                className="p-2 rounded-xl bg-ivory text-ink border border-border hover:bg-canvas transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ivory"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full flex-1 flex items-center justify-center overflow-hidden rounded-2xl bg-canvas/10 p-2">
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.alt}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[76vh] w-auto h-auto object-contain rounded-xl"
              />
            </div>

            <div className="mt-3 px-4 py-2 rounded-xl bg-ivory/95 border border-border text-sm sm:text-base font-semibold text-ink text-center">
              {lightboxItem.name}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

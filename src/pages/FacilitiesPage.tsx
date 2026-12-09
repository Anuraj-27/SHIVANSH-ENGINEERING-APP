import React, { useState } from 'react';
import { Cog } from 'lucide-react';
import { FACILITIES_MACHINES } from '../data/facilitiesData';
import { usePublishedMedia, getPublishedFacilityImage } from '../services/publishedMedia';

export const FacilitiesPage: React.FC = () => {
  const { items: publishedMedia } = usePublishedMedia();
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});

  const handleImageError = (imageUrl: string) => {
    setFailedImageUrls((prev) => (prev[imageUrl] ? prev : { ...prev, [imageUrl]: true }));
  };

  return (
    <div className="bg-canvas min-h-[80vh] pt-7 pb-14 sm:pt-9 sm:pb-16 border-b border-border relative font-sans">
      <div className="blueprint-watermark" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Compact Centered Heading */}
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="font-display font-normal text-[28px] sm:text-[32px] lg:text-[38px] text-ink tracking-normal leading-tight">
            Our Machining and Assembly Facilities
          </h1>
          <div className="w-12 h-[3px] bg-sage rounded-full mx-auto mt-2.5" aria-hidden="true" />
        </div>

        {/* 3-Column Display-Only Machine Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 max-w-6xl mx-auto">
          {FACILITIES_MACHINES.map((machine) => {
            const publishedPhoto = getPublishedFacilityImage(publishedMedia, machine.id);
            const resolvedUrl = publishedPhoto?.imageUrl || machine.defaultImageUrl || '';
            const showPhoto = Boolean(resolvedUrl && !failedImageUrls[resolvedUrl]);
            const imageAlt = publishedPhoto?.altText?.trim() || machine.name;

            return (
              <article
                key={machine.id}
                className="bg-ivory rounded-2xl border border-border shadow-soft-diffused flex flex-col overflow-hidden"
              >
                {/* Top Machine Photo Frame */}
                <div className="w-full aspect-[4/3] bg-canvas border-b border-border p-3 sm:p-4 flex items-center justify-center overflow-hidden">
                  {showPhoto ? (
                    <img
                      src={resolvedUrl}
                      alt={imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() => handleImageError(resolvedUrl)}
                      className="w-full h-full object-contain object-center"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-ink/25 select-none">
                      <Cog className="w-9 h-9" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                  )}
                </div>

                {/* Machine Title & Inline Specifications */}
                <div className="p-5 sm:p-6 flex-1 flex flex-col">
                  <h2 className="text-base sm:text-[17px] font-semibold text-ink leading-snug font-sans pb-3 mb-3 border-b border-border">
                    {machine.name}
                  </h2>

                  <dl className="divide-y divide-border/60 text-[13px] sm:text-sm flex-1 flex flex-col">
                    {machine.specs.map((spec) => (
                      <div
                        key={spec.label}
                        className="flex items-baseline justify-between gap-4 py-2 first:pt-0"
                      >
                        <dt className="text-ink/70 font-medium shrink-0">{spec.label}</dt>
                        <dd className="text-ink font-semibold text-right tabular-nums">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                    <div className="flex items-baseline justify-between gap-4 pt-2 mt-auto">
                      <dt className="text-ink/70 font-medium shrink-0">Make</dt>
                      <dd className="text-ink font-semibold text-right">{machine.make}</dd>
                    </div>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  DraftingCompass,
  Factory,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { Link } from '../router/Router';
import {
  getPublishedAboutHeroVideo,
  usePublishedMedia,
} from '../services/publishedMedia';

const FALLBACK_POSTER_URL = '/slitting-line-factory.png';
const FALLBACK_POSTER_ALT = 'Shivansh Engineering precision metal slitting line';

interface CapabilityIconProps {
  className?: string;
  strokeWidth?: number;
}

const CraneIcon: React.FC<CapabilityIconProps> = ({ className, strokeWidth = 1.75 }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 21h9" />
    <path d="M6 21V4h3v17" />
    <path d="M3 8h18" />
    <path d="M6 4L3 8" />
    <path d="M9 4l10 4" />
    <path d="M18 8v8.5a1.5 1.5 0 0 1-3 0" />
  </svg>
);

const SUBSIDIARIES = [
  { id: 'bhairava-industries', name: 'Bhairava Industries' },
  { id: 'steel-tech-equipments', name: 'Steel Tech Equipments' },
];

const CAPABILITIES = [
  {
    id: 'consultancy-design',
    title: 'Consultancy & Design',
    description:
      'Equipment upgrades, machinery design, GA and foundation drawings, and plant and utility layouts for second-hand lines.',
    Icon: DraftingCompass,
  },
  {
    id: 'manufacturing-supply',
    title: 'Manufacturing & Supply',
    description:
      'Manufacture and supply of machinery for metal rolling and strip processing.',
    Icon: Factory,
  },
  {
    id: 'erection-commissioning',
    title: 'Erection & Commissioning',
    description: 'Installation and commissioning of metal processing machinery.',
    Icon: CraneIcon,
  },
  {
    id: 'refurbishment-reengineering',
    title: 'Refurbishment & Re-engineering',
    description:
      'Reverse engineering, equipment refurbishment, and replacement of critical parts in existing lines.',
    Icon: Wrench,
  },
];

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const AboutPage: React.FC = () => {
  const { items: publishedMedia } = usePublishedMedia();
  const activeVideo = getPublishedAboutHeroVideo(publishedMedia);
  const videoUrl = activeVideo?.imageUrl || '';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(getInitialReducedMotion);
  const [userPaused, setUserPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const isMutedRef = useRef<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);
  const [hasStartedOnce, setHasStartedOnce] = useState<boolean>(false);
  const [failedVideoUrl, setFailedVideoUrl] = useState<string>('');

  const showVideo = Boolean(videoUrl && failedVideoUrl !== videoUrl);

  // Respect live OS reduced-motion preference changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Reset per-video error & blocked flags when the active video URL changes,
  // while preserving the visitor's explicit pause and mute choices.
  useEffect(() => {
    setAutoplayBlocked(false);
    setHasStartedOnce(false);
    setIsPlaying(false);
  }, [videoUrl]);

  // Keep muted state synchronized on the video element without affecting play/pause state
  useEffect(() => {
    isMutedRef.current = isMuted;
    const el = videoRef.current;
    if (!el) return;
    el.muted = isMuted;
  }, [isMuted, videoUrl]);

  // Attempt muted inline autoplay when allowed and not explicitly paused
  useEffect(() => {
    const el = videoRef.current;
    if (!showVideo || !el) return;

    if (prefersReducedMotion || userPaused) {
      el.pause();
      setIsPlaying(false);
      return;
    }

    el.muted = isMutedRef.current;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setHasStartedOnce(true);
          setAutoplayBlocked(false);
        })
        .catch(() => {
          setIsPlaying(false);
          setAutoplayBlocked(true);
        });
    }
  }, [showVideo, videoUrl, prefersReducedMotion, userPaused]);

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;

    if (el.paused) {
      setUserPaused(false);
      setAutoplayBlocked(false);
      el.muted = isMuted;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setHasStartedOnce(true);
          })
          .catch(() => {
            setIsPlaying(false);
            setAutoplayBlocked(true);
          });
      }
    } else {
      el.pause();
      setUserPaused(true);
      setIsPlaying(false);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  };

  const showCenterPlayOverlay =
    showVideo && !isPlaying && (autoplayBlocked || (prefersReducedMotion && !hasStartedOnce));

  return (
    <div className="bg-canvas min-h-[85vh] py-10 sm:py-14 lg:py-16 border-b border-border relative font-sans">
      <div className="blueprint-watermark" aria-hidden="true" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16 sm:space-y-20">
        {/* Section 1: Overlapping Architectural Hero */}
        <section aria-labelledby="about-hero-heading">
          <div className="flex flex-col lg:grid lg:grid-cols-[38%_12%_50%] lg:items-stretch">
            {/* Dark Teal Text Panel (0% to 50% on desktop; unobstructed text strictly inside 0%–38%) */}
            <div className="bg-[#223f49] text-white rounded-none p-7 sm:p-10 lg:row-start-1 lg:col-start-1 lg:col-end-3 lg:mb-8 lg:pl-10 lg:py-11 xl:pl-12 xl:py-12 lg:pr-[28%] flex flex-col justify-center">
              <p className="text-xs font-sans font-semibold uppercase tracking-[0.16em] text-white/80">
                ABOUT US
              </p>

              <h1
                id="about-hero-heading"
                className="font-display font-normal text-3xl sm:text-4xl xl:text-[42px] text-white leading-[1.15] tracking-normal mt-3 text-balance"
              >
                About Shivansh Engineering
              </h1>

              <div className="w-12 h-[2px] bg-sage my-5" aria-hidden="true" />

              <div className="space-y-4 text-sm sm:text-[15px] text-white/90 leading-relaxed font-sans">
                <p>
                  Since 2006, we have provided precision engineering for the global metal industry,
                  working with carbon steel, stainless steel, aluminium, copper and brass.
                </p>
                <p>
                  From consultancy and design to manufacturing and commissioning, we support new
                  and existing metal processing lines.
                </p>
              </div>
            </div>

            {/* Landscape Hero Video / Fallback Poster (38% to 100% on desktop, offset slightly down) */}
            <div className="lg:row-start-1 lg:col-start-2 lg:col-end-4 lg:mt-8 z-10 flex items-center">
              <div className="relative w-full aspect-video bg-[#182f37] rounded-none overflow-hidden shadow-card-elevated">
                {showVideo ? (
                  <>
                    <video
                      ref={videoRef}
                      key={videoUrl}
                      src={videoUrl}
                      poster={FALLBACK_POSTER_URL}
                      loop
                      muted={isMuted}
                      playsInline
                      preload="metadata"
                      aria-label={activeVideo?.altText || 'About Shivansh Engineering video'}
                      onPlay={() => {
                        setIsPlaying(true);
                        setHasStartedOnce(true);
                        setAutoplayBlocked(false);
                      }}
                      onPause={() => {
                        setIsPlaying(false);
                      }}
                      onError={() => {
                        setFailedVideoUrl(videoUrl);
                        setIsPlaying(false);
                      }}
                      className="w-full h-full object-cover block"
                    />

                    {/* Accessible Poster Play Button when autoplay is blocked or reduced motion is preferred */}
                    {showCenterPlayOverlay && (
                      <div className="absolute inset-0 bg-[#223f49]/35 flex items-center justify-center">
                        <button
                          type="button"
                          onClick={handleTogglePlay}
                          aria-label="Play About Shivansh Engineering video"
                          className="w-16 h-16 rounded-full bg-[#223f49]/90 hover:bg-[#223f49] text-white border border-white/30 shadow-card-elevated flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#223f49]"
                        >
                          <Play className="w-7 h-7 fill-white translate-x-0.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {/* Compact Bottom-Right Playback Controls */}
                    <div className="absolute bottom-3 right-3 flex items-center gap-2 z-20">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                        aria-pressed={isPlaying}
                        className="min-w-[40px] min-h-[40px] px-2.5 bg-[#223f49]/85 hover:bg-[#223f49] text-white border border-white/25 flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Play className="w-4 h-4 fill-white" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleMute}
                        aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                        aria-pressed={!isMuted}
                        className="min-w-[40px] min-h-[40px] px-2.5 bg-[#223f49]/85 hover:bg-[#223f49] text-white border border-white/25 flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        {isMuted ? (
                          <VolumeX className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <img
                    src={FALLBACK_POSTER_URL}
                    alt={FALLBACK_POSTER_ALT}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover block"
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Our Subsidiaries */}
        <section aria-labelledby="subsidiaries-heading">
          <div className="mb-7">
            <h2
              id="subsidiaries-heading"
              className="font-display font-normal text-2xl sm:text-3xl text-ink tracking-normal"
            >
              Our Subsidiaries
            </h2>
            <div className="w-12 h-[2px] bg-sage mt-3" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {SUBSIDIARIES.map((subsidiary) => (
              <div
                key={subsidiary.id}
                className="bg-ivory border border-border rounded-2xl px-7 py-8 shadow-soft-diffused flex flex-col items-center justify-center text-center min-h-[140px]"
              >
                <span
                  className="w-11 h-11 rounded-xl bg-sage/12 text-sage flex items-center justify-center mb-4"
                  aria-hidden="true"
                >
                  <Building2 className="w-5 h-5" strokeWidth={1.75} />
                </span>
                <h3 className="font-display font-normal text-xl sm:text-2xl text-ink leading-snug">
                  {subsidiary.name}
                </h3>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Engineering Capabilities */}
        <section aria-labelledby="capabilities-heading">
          <div className="mb-7">
            <h2
              id="capabilities-heading"
              className="font-display font-normal text-2xl sm:text-3xl text-ink tracking-normal"
            >
              Engineering Capabilities
            </h2>
            <div className="w-12 h-[2px] bg-sage mt-3" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CAPABILITIES.map(({ id, title, description, Icon }) => (
              <div
                key={id}
                className="bg-ivory border border-border rounded-2xl p-6 sm:p-7 shadow-soft-diffused flex items-start gap-4 sm:gap-5"
              >
                <span
                  className="w-11 h-11 rounded-xl bg-sage/12 text-sage flex items-center justify-center shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  <Icon className="w-5 h-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold text-ink leading-snug font-sans">
                    {title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-ink/85 leading-relaxed mt-2 font-sans">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <Link
              href="/services"
              className="inline-flex items-center gap-2 text-sm sm:text-base font-semibold text-ink hover:text-ink-hover underline decoration-sage underline-offset-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded"
            >
              <span>Explore all services</span>
              <ArrowRight className="w-4 h-4 text-sage" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

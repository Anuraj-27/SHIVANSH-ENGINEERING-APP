import React from 'react';
import {
  ArrowRight,
  ClipboardList,
  Cog,
  DraftingCompass,
  Factory,
  PencilRuler,
  RefreshCw,
  Repeat,
  ScanSearch,
  Wrench,
} from 'lucide-react';
import { useRouter } from '../router/Router';

interface ServiceIconProps {
  className?: string;
  strokeWidth?: number;
}

const CraneIcon: React.FC<ServiceIconProps> = ({ className, strokeWidth = 1.75 }) => (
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

interface ServiceItem {
  id: string;
  title: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const SERVICES: ServiceItem[] = [
  { id: 'consultancy', title: 'Consultancy Service', Icon: ClipboardList },
  { id: 'design', title: 'Design of various machinery', Icon: DraftingCompass },
  { id: 'engineering', title: 'Engineering', Icon: Cog },
  { id: 'manufacture', title: 'Manufacture and Supply', Icon: Factory },
  { id: 'commissioning', title: 'Erection and Commissioning', Icon: CraneIcon },
  { id: 'refurbish', title: 'Refurbish', Icon: Wrench },
  { id: 'reverse-engineering', title: 'Reverse engineering', Icon: ScanSearch },
  { id: 'second-hand-lines', title: 'Engineering for second hand lines', Icon: RefreshCw },
  { id: 're-engineering', title: 'Re-Engineering and replacement', Icon: Repeat },
  { id: 'foundation-drawing', title: 'Founding drawing', Icon: PencilRuler },
];

export const ServicesPage: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <div className="bg-canvas min-h-[80vh] py-12 sm:py-14 border-b border-border relative font-sans">
      <div className="blueprint-watermark" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Centered Page Heading */}
        <div className="text-center mb-9 sm:mb-10">
          <h1 className="font-display font-normal text-3xl sm:text-4xl lg:text-5xl text-ink tracking-normal leading-tight">
            Our Services
          </h1>
          <div className="w-14 h-[3px] bg-sage rounded-full mx-auto mt-3.5" aria-hidden="true" />
        </div>

        {/* Responsive Services Card Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mb-14 max-w-6xl mx-auto">
          {SERVICES.map(({ id, title, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate('/contact')}
              className="bg-ivory rounded-2xl border border-border px-5 py-5 sm:px-6 sm:py-6 min-h-[96px] h-full w-full flex items-center gap-4 text-left shadow-soft-diffused hover:shadow-card-elevated hover:border-sage transition-[border-color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
              <span
                className="w-11 h-11 rounded-xl bg-sage/12 text-sage flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Icon className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <span className="text-[15px] sm:text-base font-semibold text-ink leading-snug font-sans break-words">
                {title}
              </span>
            </button>
          ))}
        </div>

        {/* Bottom Action Section */}
        <div className="pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 max-w-6xl mx-auto">
          <div className="text-xs font-sans text-ink font-semibold uppercase tracking-[0.1em]">
            Turnkey Engineering · Design · Refurbishment · Commissioning
          </div>
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-7 py-3 text-xs sm:text-sm font-semibold text-ivory bg-ink hover:bg-ink-hover rounded-xl transition-colors duration-150 shadow-soft-diffused flex items-center gap-2 font-sans cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            <span>Request Service Quotation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};


export interface GalleryPhoto {
  id: string;
  title: string;
  category?: 'processing-line' | 'equipment' | 'installation';
  location?: string;
  speed?: string;
  imageUrl: string;
  uploadedAt: string;
}

export interface LandingShowcaseImage {
  id: string;
  title: string;
  imageUrl: string;
}

const LANDING_IMAGES_STORAGE_KEY = 'shivansh_landing_images';

// Initial default landing showcase images
export const DEFAULT_LANDING_IMAGES: LandingShowcaseImage[] = [
  {
    id: 'landing-1',
    title: 'CONTINUOUS HIGH-SPEED SLITTING LINE',
    imageUrl: '/slitting-line-factory.png',
  },
  {
    id: 'landing-2',
    title: 'CNC 6-HI PRECISION ROLLER LEVELER',
    imageUrl: '/Gemini_Generated_Image_gd0eubgd0eubgd0e.png',
  },
  {
    id: 'landing-3',
    title: 'FLYING SHEAR CUT-TO-LENGTH SYSTEM',
    imageUrl: '/slitting-line-factory.png',
  },
  {
    id: 'landing-4',
    title: 'HEAVY-DUTY DOUBLE MANDREL DECOILER',
    imageUrl: '/Gemini_Generated_Image_gd0eubgd0eubgd0e.png',
  },
  {
    id: 'landing-5',
    title: 'CONTINUOUS TENSION LEVELING LINE',
    imageUrl: '/slitting-line-factory.png',
  },
];

// Initial default gallery items
export const DEFAULT_GALLERY: GalleryPhoto[] = [
  {
    id: 'gal-1',
    title: 'Continuous High-Speed Slitting Line - 2200mm Width',
    category: 'processing-line',
    location: 'Sanaswadi Plant II, Pune',
    speed: '300 m/min',
    imageUrl: '/slitting-line-factory.png',
    uploadedAt: '2026-01-15',
  },
  {
    id: 'gal-2',
    title: 'Precision Flying Shear Cut-To-Length Line',
    category: 'processing-line',
    location: 'Automotive Cluster, Chakan',
    speed: '120 cuts/min',
    imageUrl: '/slitting-line-factory.png',
    uploadedAt: '2026-02-10',
  },
  {
    id: 'gal-3',
    title: 'CNC 6-Hi 21-Roll Cassette Leveler Unit',
    category: 'equipment',
    location: 'Steel Service Center, Gujarat',
    speed: '< 2 I-Units Flatness',
    imageUrl: '/slitting-line-factory.png',
    uploadedAt: '2026-02-28',
  },
  {
    id: 'gal-4',
    title: 'High-Capacity Hydraulic Double-Mandrel Decoiler',
    category: 'equipment',
    location: 'Tube Mill Division, Tarapur',
    speed: '35 MT Payload',
    imageUrl: '/slitting-line-factory.png',
    uploadedAt: '2026-03-05',
  },
  {
    id: 'gal-5',
    title: 'High-Tension Elongation Leveling & Tension Bridle Line',
    category: 'processing-line',
    location: 'Aluminium Coil Plant, Belgaum',
    speed: '350 m/min',
    imageUrl: '/slitting-line-factory.png',
    uploadedAt: '2026-03-12',
  },
  {
    id: 'gal-6',
    title: 'Continuous High-Cycle Hydraulic Rotary Crop Shear',
    category: 'equipment',
    location: 'Cold Rolling Mill, Faridabad',
    speed: '16.0 mm Shear Capacity',
    imageUrl: '/slitting-line-factory.png',
    uploadedAt: '2026-03-18',
  },
];

export const getStoredLandingImages = (): LandingShowcaseImage[] => {
  if (typeof window === 'undefined') return DEFAULT_LANDING_IMAGES;
  try {
    const data = localStorage.getItem(LANDING_IMAGES_STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to load landing images from storage', e);
  }
  return DEFAULT_LANDING_IMAGES;
};


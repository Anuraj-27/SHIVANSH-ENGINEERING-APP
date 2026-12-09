export interface FacilitySpec {
  label: string;
  value: string;
}

export interface FacilityMachine {
  id: string;
  name: string;
  adminLabel: string;
  specs: FacilitySpec[];
  make: string;
  defaultImageUrl?: string;
}

export const FACILITIES_MACHINES: FacilityMachine[] = [
  {
    id: 'vmc-4100x2140',
    name: 'Vertical Machining Centre (VMC)',
    adminLabel: 'Vertical Machining Centre (VMC) — Table 4100 × 2140 mm',
    specs: [
      { label: 'Table Size', value: '4100 × 2140 mm' },
      { label: 'X-Axis Travel', value: '4000 mm' },
      { label: 'Y-Axis Travel', value: '2700 mm' },
      { label: 'Z-Axis Travel', value: '1710 mm' },
    ],
    make: 'HARTFORD',
  },
  {
    id: 'vmc-2000x1000',
    name: 'Vertical Machining Centre (VMC)',
    adminLabel: 'Vertical Machining Centre (VMC) — Table 2000 × 1000 mm',
    specs: [
      { label: 'Table Size', value: '2000 × 1000 mm' },
      { label: 'X-Axis Travel', value: '2000 mm' },
      { label: 'Y-Axis Travel', value: '1200 mm' },
      { label: 'Z-Axis Travel', value: '800 mm' },
    ],
    make: 'BFW',
  },
  {
    id: 'hbm-3000x1200x2500',
    name: 'Horizontal Borer (HBM)',
    adminLabel: 'Horizontal Borer (HBM)',
    specs: [
      { label: 'X-Axis Travel', value: '3000 mm' },
      { label: 'Y-Axis Travel', value: '1200 mm' },
      { label: 'Z-Axis Travel', value: '2500 mm' },
      { label: 'Centre Height', value: '1000 mm' },
      { label: 'Spindle', value: '110 × 600' },
    ],
    make: 'SROOCO',
  },
  {
    id: 'plano',
    name: 'Plano',
    adminLabel: 'Plano',
    specs: [],
    make: 'WACHTBERGER',
  },
  {
    id: 'vtl-1500x1300',
    name: 'Vertical Turning Lathe (VTL)',
    adminLabel: 'Vertical Turning Lathe (VTL)',
    specs: [
      { label: 'Capacity', value: 'Up to OD 1500 × 1300 mm' },
    ],
    make: 'EZIO',
  },
  {
    id: 'radial-drilling-50',
    name: 'Radial Drilling Machine',
    adminLabel: 'Radial Drilling Machine',
    specs: [
      { label: 'Capacity', value: 'Up to 50 mm' },
    ],
    make: '—',
  },
  {
    id: 'band-saw-375',
    name: 'Band Saw Cutting Machine',
    adminLabel: 'Band Saw Cutting Machine',
    specs: [
      { label: 'Capacity', value: 'Up to OD 375 mm' },
    ],
    make: '—',
  },
  {
    id: 'lathe-300x3000',
    name: 'Lathe',
    adminLabel: 'Lathe — Centre 300 mm × 3000 mm',
    specs: [
      { label: 'Centre', value: '300 mm × 3000 mm' },
    ],
    make: 'ACCUMAN',
  },
  {
    id: 'lathe-400x1200',
    name: 'Lathe',
    adminLabel: 'Lathe — Centre 400 mm × 1200 mm',
    specs: [
      { label: 'Centre', value: '400 mm × 1200 mm' },
    ],
    make: 'ACCUMAN',
  },
];

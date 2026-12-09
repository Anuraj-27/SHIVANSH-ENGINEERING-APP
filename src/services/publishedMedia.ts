import { useState, useEffect } from 'react';
import { GalleryPhoto } from './mediaStore';

export type PublishedMediaSection =
  | 'homepage_showcase'
  | 'homepage_hero'
  | 'gallery'
  | 'processing_line'
  | 'equipment'
  | 'facilities';

export interface PublishedMediaItem {
  id: string;
  section: PublishedMediaSection;
  slot: string | null;
  title: string;
  altText: string;
  imageUrl: string;
  displayOrder: number;
  category?: 'processing-line' | 'equipment' | 'installation';
  location?: string;
  speed?: string;
  uploadedAt?: string;
}

interface MediaApiResponse {
  ok?: boolean;
  items?: PublishedMediaItem[];
}

const PUBLISHED_MEDIA_EVENT = 'shivansh-published-media-updated';
let cachedItems: PublishedMediaItem[] | null = null;
let inFlightRequest: Promise<PublishedMediaItem[]> | null = null;

export function normalizeMediaSlot(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’'`"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function fetchPublishedMedia(forceRefresh = false): Promise<PublishedMediaItem[]> {
  if (!forceRefresh && cachedItems !== null) {
    return cachedItems;
  }

  if (forceRefresh || !inFlightRequest) {
    inFlightRequest = fetch('/api/media', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...(forceRefresh ? { cache: 'no-store' as const } : {}),
    })
      .then(async (res) => {
        if (!res.ok) return cachedItems ?? [];
        const data = (await res.json().catch(() => null)) as MediaApiResponse | null;
        if (!data?.ok || !Array.isArray(data.items)) return cachedItems ?? [];
        cachedItems = data.items;
        return data.items;
      })
      .catch(() => cachedItems ?? [])
      .finally(() => {
        inFlightRequest = null;
      });
  }

  return inFlightRequest;
}

export function prependPublishedMediaItem(item: PublishedMediaItem): void {
  const existing = cachedItems ?? [];
  cachedItems = [item, ...existing.filter((entry) => entry.id !== item.id)];
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PUBLISHED_MEDIA_EVENT));
  }
}

export function usePublishedMedia(): { items: PublishedMediaItem[]; loaded: boolean } {
  const [items, setItems] = useState<PublishedMediaItem[]>(cachedItems ?? []);
  const [loaded, setLoaded] = useState<boolean>(cachedItems !== null);

  useEffect(() => {
    let active = true;
    fetchPublishedMedia().then((result) => {
      if (!active) return;
      setItems(result);
      setLoaded(true);
    });

    const handleUpdated = () => {
      if (!active) return;
      setItems(cachedItems ?? []);
      setLoaded(true);
    };

    window.addEventListener(PUBLISHED_MEDIA_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(PUBLISHED_MEDIA_EVENT, handleUpdated);
    };
  }, []);

  return { items, loaded };
}

export function getPublishedHomepageHero(items: PublishedMediaItem[]): PublishedMediaItem | null {
  const heroItem = items.find((item) => item.section === 'homepage_hero');
  if (heroItem) return heroItem;
  return items.find((item) => item.section === 'homepage_showcase') || null;
}

export interface PublishedGalleryPhoto extends GalleryPhoto {
  altText?: string;
}

export function getPublishedGalleryPhotos(items: PublishedMediaItem[]): PublishedGalleryPhoto[] {
  return items
    .filter((item) => item.section === 'gallery')
    .map((item) => ({
      id: item.id,
      title: item.title,
      altText: item.altText || item.title,
      category: item.category,
      imageUrl: item.imageUrl,
      uploadedAt: item.uploadedAt || '',
    }));
}

export function getPublishedProcessingLineImage(
  items: PublishedMediaItem[],
  slug: string
): PublishedMediaItem | null {
  const target = normalizeMediaSlot(slug);
  return (
    items.find(
      (item) =>
        item.section === 'processing_line' &&
        item.slot !== null &&
        normalizeMediaSlot(item.slot) === target
    ) || null
  );
}

export function getPublishedEquipmentImage(
  items: PublishedMediaItem[],
  equipmentName: string
): PublishedMediaItem | null {
  const target = normalizeMediaSlot(equipmentName);
  return (
    items.find(
      (item) =>
        item.section === 'equipment' &&
        item.slot !== null &&
        normalizeMediaSlot(item.slot) === target
    ) || null
  );
}

export function getPublishedFacilityImage(
  items: PublishedMediaItem[],
  machineId: string
): PublishedMediaItem | null {
  const target = normalizeMediaSlot(machineId);
  return (
    items.find(
      (item) =>
        item.section === 'facilities' &&
        item.slot !== null &&
        normalizeMediaSlot(item.slot) === target
    ) || null
  );
}

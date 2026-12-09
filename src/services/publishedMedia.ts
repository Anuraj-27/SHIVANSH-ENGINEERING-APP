import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_GALLERY, GalleryPhoto } from './mediaStore';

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
  hiddenBundledGalleryIds?: string[];
}

interface PublishedMediaSnapshot {
  items: PublishedMediaItem[];
  hiddenBundledGalleryIds: string[];
}

const PUBLISHED_MEDIA_EVENT = 'shivansh-published-media-updated';
let cachedItems: PublishedMediaItem[] | null = null;
let cachedHiddenBundledGalleryIds: string[] = [];
let inFlightRequest: Promise<PublishedMediaSnapshot> | null = null;

function notifyPublishedMediaUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PUBLISHED_MEDIA_EVENT));
  }
}

export function normalizeMediaSlot(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’'`"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function fetchPublishedMedia(forceRefresh = false): Promise<PublishedMediaSnapshot> {
  if (!forceRefresh && cachedItems !== null) {
    return {
      items: cachedItems,
      hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
    };
  }

  if (forceRefresh || !inFlightRequest) {
    inFlightRequest = fetch('/api/media', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          return {
            items: cachedItems ?? [],
            hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
          };
        }
        const data = (await res.json().catch(() => null)) as MediaApiResponse | null;
        if (!data?.ok || !Array.isArray(data.items)) {
          return {
            items: cachedItems ?? [],
            hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
          };
        }
        cachedItems = data.items;
        cachedHiddenBundledGalleryIds = Array.isArray(data.hiddenBundledGalleryIds)
          ? data.hiddenBundledGalleryIds.filter((id): id is string => typeof id === 'string')
          : [];
        notifyPublishedMediaUpdated();
        return {
          items: cachedItems,
          hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
        };
      })
      .catch(() => ({
        items: cachedItems ?? [],
        hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
      }))
      .finally(() => {
        inFlightRequest = null;
      });
  }

  return inFlightRequest;
}

export function prependPublishedMediaItem(item: PublishedMediaItem): void {
  const existing = cachedItems ?? [];
  cachedItems = [item, ...existing.filter((entry) => entry.id !== item.id)];
  notifyPublishedMediaUpdated();
}

export function removePublishedGalleryItemFromCache(id: string): void {
  const existing = cachedItems ?? [];
  cachedItems = existing.filter((entry) => !(entry.section === 'gallery' && entry.id === id));
  notifyPublishedMediaUpdated();
}

export function hideBundledGalleryItemInCache(bundledId: string): void {
  if (!cachedHiddenBundledGalleryIds.includes(bundledId)) {
    cachedHiddenBundledGalleryIds = [...cachedHiddenBundledGalleryIds, bundledId];
  }
  notifyPublishedMediaUpdated();
}

export function usePublishedMedia(): {
  items: PublishedMediaItem[];
  hiddenBundledGalleryIds: string[];
  loaded: boolean;
  refresh: () => Promise<PublishedMediaSnapshot>;
} {
  const [items, setItems] = useState<PublishedMediaItem[]>(cachedItems ?? []);
  const [hiddenBundledGalleryIds, setHiddenBundledGalleryIds] = useState<string[]>(
    cachedHiddenBundledGalleryIds
  );
  const [loaded, setLoaded] = useState<boolean>(cachedItems !== null);

  useEffect(() => {
    let active = true;
    fetchPublishedMedia().then((result) => {
      if (!active) return;
      setItems(result.items);
      setHiddenBundledGalleryIds(result.hiddenBundledGalleryIds);
      setLoaded(true);
    });

    const handleUpdated = () => {
      if (!active) return;
      setItems(cachedItems ?? []);
      setHiddenBundledGalleryIds(cachedHiddenBundledGalleryIds);
      setLoaded(true);
    };

    window.addEventListener(PUBLISHED_MEDIA_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(PUBLISHED_MEDIA_EVENT, handleUpdated);
    };
  }, []);

  const refresh = useCallback(() => fetchPublishedMedia(true), []);

  return { items, hiddenBundledGalleryIds, loaded, refresh };
}

export function getPublishedHomepageHero(items: PublishedMediaItem[]): PublishedMediaItem | null {
  const heroItem = items.find((item) => item.section === 'homepage_hero');
  if (heroItem) return heroItem;
  return items.find((item) => item.section === 'homepage_showcase') || null;
}

export interface PublishedGalleryPhoto extends GalleryPhoto {
  altText?: string;
  source?: 'uploaded' | 'bundled';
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
      source: 'uploaded',
    }));
}

export function getVisibleGalleryPhotos(
  items: PublishedMediaItem[],
  hiddenBundledGalleryIds: string[]
): PublishedGalleryPhoto[] {
  const hiddenSet = new Set(hiddenBundledGalleryIds);
  const uploaded = getPublishedGalleryPhotos(items);
  const bundled: PublishedGalleryPhoto[] = DEFAULT_GALLERY.filter(
    (item) => !hiddenSet.has(item.id)
  ).map((item) => ({
    ...item,
    altText: item.title,
    source: 'bundled',
  }));
  return [...uploaded, ...bundled];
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

import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_GALLERY, GalleryPhoto } from './mediaStore';
import { PROCESSING_LINES } from '../data/processingLinesData';
import { EQUIPMENTS_LIST } from '../data/equipmentsData';

export type PublishedMediaSection =
  | 'homepage_showcase'
  | 'homepage_hero'
  | 'gallery'
  | 'processing_line'
  | 'equipment'
  | 'facilities'
  | 'about_hero_video';

export type GalleryFilterCategory = 'processing-line' | 'equipment';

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
  mimeType?: string;
  sizeBytes?: number;
  fileName?: string;
}

interface MediaApiResponse {
  ok?: boolean;
  items?: PublishedMediaItem[];
  hiddenBundledGalleryIds?: string[];
  hiddenProductGalleryIds?: string[];
}

interface PublishedMediaSnapshot {
  items: PublishedMediaItem[];
  hiddenBundledGalleryIds: string[];
  hiddenProductGalleryIds: string[];
}

const PUBLISHED_MEDIA_EVENT = 'shivansh-published-media-updated';
let cachedItems: PublishedMediaItem[] | null = null;
let cachedHiddenBundledGalleryIds: string[] = [];
let cachedHiddenProductGalleryIds: string[] = [];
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

export function getProductGalleryId(kind: GalleryFilterCategory, slugOrName: string): string {
  return `product-${kind}-${normalizeMediaSlot(slugOrName)}`;
}

function normalizeGalleryImageKey(imageUrl: string): string {
  const trimmed = imageUrl.trim();
  if (!trimmed) return '';
  if (typeof window !== 'undefined' && trimmed.startsWith(`${window.location.origin}/`)) {
    return trimmed.slice(window.location.origin.length);
  }
  return trimmed;
}

export async function fetchPublishedMedia(forceRefresh = false): Promise<PublishedMediaSnapshot> {
  if (!forceRefresh && cachedItems !== null) {
    return {
      items: cachedItems,
      hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
      hiddenProductGalleryIds: cachedHiddenProductGalleryIds,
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
            hiddenProductGalleryIds: cachedHiddenProductGalleryIds,
          };
        }
        const data = (await res.json().catch(() => null)) as MediaApiResponse | null;
        if (!data?.ok || !Array.isArray(data.items)) {
          return {
            items: cachedItems ?? [],
            hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
            hiddenProductGalleryIds: cachedHiddenProductGalleryIds,
          };
        }
        cachedItems = data.items;
        cachedHiddenBundledGalleryIds = Array.isArray(data.hiddenBundledGalleryIds)
          ? data.hiddenBundledGalleryIds.filter((id): id is string => typeof id === 'string')
          : [];
        cachedHiddenProductGalleryIds = Array.isArray(data.hiddenProductGalleryIds)
          ? data.hiddenProductGalleryIds.filter((id): id is string => typeof id === 'string')
          : [];
        notifyPublishedMediaUpdated();
        return {
          items: cachedItems,
          hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
          hiddenProductGalleryIds: cachedHiddenProductGalleryIds,
        };
      })
      .catch(() => ({
        items: cachedItems ?? [],
        hiddenBundledGalleryIds: cachedHiddenBundledGalleryIds,
        hiddenProductGalleryIds: cachedHiddenProductGalleryIds,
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

export function hideProductGalleryItemInCache(productGalleryId: string): void {
  if (!cachedHiddenProductGalleryIds.includes(productGalleryId)) {
    cachedHiddenProductGalleryIds = [...cachedHiddenProductGalleryIds, productGalleryId];
  }
  notifyPublishedMediaUpdated();
}

export function restoreProductGalleryItemInCache(productGalleryId: string): void {
  cachedHiddenProductGalleryIds = cachedHiddenProductGalleryIds.filter(
    (entry) => entry !== productGalleryId
  );
  notifyPublishedMediaUpdated();
}

export function setPublishedAboutHeroVideoInCache(item: PublishedMediaItem): void {
  const existing = cachedItems ?? [];
  cachedItems = [
    item,
    ...existing.filter((entry) => entry.section !== 'about_hero_video'),
  ];
  notifyPublishedMediaUpdated();
}

export function clearPublishedAboutHeroVideoInCache(id?: string): void {
  const existing = cachedItems ?? [];
  cachedItems = existing.filter((entry) =>
    id
      ? !(entry.section === 'about_hero_video' && entry.id === id)
      : entry.section !== 'about_hero_video'
  );
  notifyPublishedMediaUpdated();
}

export function usePublishedMedia(): {
  items: PublishedMediaItem[];
  hiddenBundledGalleryIds: string[];
  hiddenProductGalleryIds: string[];
  loaded: boolean;
  refresh: () => Promise<PublishedMediaSnapshot>;
} {
  const [items, setItems] = useState<PublishedMediaItem[]>(cachedItems ?? []);
  const [hiddenBundledGalleryIds, setHiddenBundledGalleryIds] = useState<string[]>(
    cachedHiddenBundledGalleryIds
  );
  const [hiddenProductGalleryIds, setHiddenProductGalleryIds] = useState<string[]>(
    cachedHiddenProductGalleryIds
  );
  const [loaded, setLoaded] = useState<boolean>(cachedItems !== null);

  useEffect(() => {
    let active = true;
    fetchPublishedMedia().then((result) => {
      if (!active) return;
      setItems(result.items);
      setHiddenBundledGalleryIds(result.hiddenBundledGalleryIds);
      setHiddenProductGalleryIds(result.hiddenProductGalleryIds);
      setLoaded(true);
    });

    const handleUpdated = () => {
      if (!active) return;
      setItems(cachedItems ?? []);
      setHiddenBundledGalleryIds(cachedHiddenBundledGalleryIds);
      setHiddenProductGalleryIds(cachedHiddenProductGalleryIds);
      setLoaded(true);
    };

    window.addEventListener(PUBLISHED_MEDIA_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(PUBLISHED_MEDIA_EVENT, handleUpdated);
    };
  }, []);

  const refresh = useCallback(() => fetchPublishedMedia(true), []);

  return { items, hiddenBundledGalleryIds, hiddenProductGalleryIds, loaded, refresh };
}

export function getPublishedHomepageHero(items: PublishedMediaItem[]): PublishedMediaItem | null {
  const heroItem = items.find((item) => item.section === 'homepage_hero');
  if (heroItem) return heroItem;
  return items.find((item) => item.section === 'homepage_showcase') || null;
}

export interface PublishedGalleryPhoto extends GalleryPhoto {
  altText?: string;
  source: 'uploaded' | 'bundled' | 'product';
  categories: GalleryFilterCategory[];
  productKind?: GalleryFilterCategory;
  productName?: string;
  isDefaultFallback?: boolean;
}

export function getPublishedGalleryPhotos(items: PublishedMediaItem[]): PublishedGalleryPhoto[] {
  return items
    .filter((item) => item.section === 'gallery')
    .map((item) => {
      const categories: GalleryFilterCategory[] =
        item.category === 'processing-line' || item.category === 'equipment' ? [item.category] : [];
      return {
        id: item.id,
        title: item.title,
        altText: item.altText || item.title,
        category: item.category,
        categories,
        imageUrl: item.imageUrl,
        uploadedAt: item.uploadedAt || '',
        source: 'uploaded',
      };
    });
}

export function getAutoProductGalleryItems(
  items: PublishedMediaItem[],
  hiddenProductGalleryIds: string[] = []
): {
  visible: PublishedGalleryPhoto[];
  hidden: PublishedGalleryPhoto[];
} {
  const hiddenSet = new Set(hiddenProductGalleryIds);
  const visiblePublished: PublishedGalleryPhoto[] = [];
  const visibleFallback: PublishedGalleryPhoto[] = [];
  const hidden: PublishedGalleryPhoto[] = [];

  for (const line of PROCESSING_LINES) {
    const publishedPhoto = getPublishedProcessingLineImage(items, line.slug);
    const imageUrl = publishedPhoto?.imageUrl || line.image;
    if (!imageUrl) continue;

    const title = publishedPhoto?.title?.trim() || line.name;
    const altText = publishedPhoto?.altText?.trim() || line.imageAlt || title;
    const entry: PublishedGalleryPhoto = {
      id: getProductGalleryId('processing-line', line.slug),
      title,
      altText,
      category: 'processing-line',
      categories: ['processing-line'],
      imageUrl,
      uploadedAt: publishedPhoto?.uploadedAt || '',
      source: 'product',
      productKind: 'processing-line',
      productName: line.name,
      isDefaultFallback: !publishedPhoto,
    };

    if (hiddenSet.has(entry.id)) {
      hidden.push(entry);
    } else if (publishedPhoto) {
      visiblePublished.push(entry);
    } else {
      visibleFallback.push(entry);
    }
  }

  for (const equipmentName of EQUIPMENTS_LIST) {
    const publishedPhoto = getPublishedEquipmentImage(items, equipmentName);
    if (!publishedPhoto?.imageUrl) continue;

    const title = publishedPhoto.title?.trim() || equipmentName;
    const altText = publishedPhoto.altText?.trim() || title;
    const entry: PublishedGalleryPhoto = {
      id: getProductGalleryId('equipment', equipmentName),
      title,
      altText,
      category: 'equipment',
      categories: ['equipment'],
      imageUrl: publishedPhoto.imageUrl,
      uploadedAt: publishedPhoto.uploadedAt || '',
      source: 'product',
      productKind: 'equipment',
      productName: equipmentName,
      isDefaultFallback: false,
    };

    if (hiddenSet.has(entry.id)) {
      hidden.push(entry);
    } else {
      visiblePublished.push(entry);
    }
  }

  return {
    visible: [...visiblePublished, ...visibleFallback],
    hidden,
  };
}

export function getAdminGalleryEntries(
  items: PublishedMediaItem[],
  hiddenBundledGalleryIds: string[] = [],
  hiddenProductGalleryIds: string[] = []
): {
  standalone: PublishedGalleryPhoto[];
  visibleProducts: PublishedGalleryPhoto[];
  hiddenProducts: PublishedGalleryPhoto[];
} {
  const hiddenBundledSet = new Set(hiddenBundledGalleryIds);
  const uploadedStandalone = getPublishedGalleryPhotos(items);
  const bundledStandalone: PublishedGalleryPhoto[] = DEFAULT_GALLERY.filter(
    (item) => !hiddenBundledSet.has(item.id)
  ).map((item) => ({
    ...item,
    altText: item.title,
    source: 'bundled',
    categories:
      item.category === 'processing-line' || item.category === 'equipment' ? [item.category] : [],
  }));

  const { visible: visibleProducts, hidden: hiddenProducts } = getAutoProductGalleryItems(
    items,
    hiddenProductGalleryIds
  );

  return {
    standalone: [...uploadedStandalone, ...bundledStandalone],
    visibleProducts,
    hiddenProducts,
  };
}

export function getVisibleGalleryPhotos(
  items: PublishedMediaItem[],
  hiddenBundledGalleryIds: string[] = [],
  hiddenProductGalleryIds: string[] = []
): PublishedGalleryPhoto[] {
  const hiddenBundledSet = new Set(hiddenBundledGalleryIds);
  const uploadedStandalone = getPublishedGalleryPhotos(items);
  const bundledStandalone: PublishedGalleryPhoto[] = DEFAULT_GALLERY.filter(
    (item) => !hiddenBundledSet.has(item.id)
  ).map((item) => ({
    ...item,
    altText: item.title,
    source: 'bundled',
    categories:
      item.category === 'processing-line' || item.category === 'equipment' ? [item.category] : [],
  }));

  const { visible: visibleProducts } = getAutoProductGalleryItems(items, hiddenProductGalleryIds);
  const publishedProducts = visibleProducts.filter((entry) => !entry.isDefaultFallback);
  const fallbackProducts = visibleProducts.filter((entry) => entry.isDefaultFallback);

  // Order ensures published photos take display precedence over bundled fallbacks.
  // Duplicate image URLs appear once under All while preserving every applicable category filter.
  const candidates: PublishedGalleryPhoto[] = [
    ...uploadedStandalone,
    ...publishedProducts,
    ...bundledStandalone,
    ...fallbackProducts,
  ];

  const deduped: PublishedGalleryPhoto[] = [];
  const byImageKey = new Map<string, PublishedGalleryPhoto>();

  for (const candidate of candidates) {
    const key = normalizeGalleryImageKey(candidate.imageUrl);
    if (!key) continue;

    const existing = byImageKey.get(key);
    if (!existing) {
      const cloned: PublishedGalleryPhoto = {
        ...candidate,
        categories: [...candidate.categories],
      };
      byImageKey.set(key, cloned);
      deduped.push(cloned);
    } else {
      for (const cat of candidate.categories) {
        if (!existing.categories.includes(cat)) {
          existing.categories.push(cat);
        }
      }
    }
  }

  return deduped;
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

export function getPublishedAboutHeroVideo(
  items: PublishedMediaItem[]
): PublishedMediaItem | null {
  return (
    items.find(
      (item) =>
        item.section === 'about_hero_video' &&
        (item.slot === null || normalizeMediaSlot(item.slot) === 'primary')
    ) || null
  );
}

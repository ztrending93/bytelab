import { getCollection, type CollectionEntry } from 'astro:content';
import type { CategoryKey } from '../site.config';

export type GuideEntry = CollectionEntry<'guides'>;

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export const formatDate = (date: Date) => dateFormatter.format(date);

export const formatDateLong = (date: Date) =>
  new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);

/** Tất cả bài đã publish (bỏ draft), mới cập nhật trước. */
export async function getGuides(): Promise<GuideEntry[]> {
  const entries = await getCollection('guides', ({ data }) => !data.draft);
  return entries.sort((a, b) => b.data.updatedDate.getTime() - a.data.updatedDate.getTime());
}

export async function getFeaturedGuides(limit = 3): Promise<GuideEntry[]> {
  const all = await getGuides();
  const featured = all.filter((entry) => entry.data.featured);
  return (featured.length > 0 ? featured : all).slice(0, limit);
}

export async function getGuidesByCategory(category: CategoryKey): Promise<GuideEntry[]> {
  const all = await getGuides();
  return all.filter((entry) => entry.data.category === category);
}

/** Ước lượng số phút đọc dựa trên body (220 từ/phút). */
export function estimateReadingTime(body: string | undefined): number {
  if (!body) return 5;
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round(words / 220));
}

export async function getRelatedGuides(entry: GuideEntry, limit = 3): Promise<GuideEntry[]> {
  const all = await getGuides();
  const sameCategory = all.filter(
    (item) => item.id !== entry.id && item.data.category === entry.data.category,
  );
  const tagSet = new Set(entry.data.tags);
  const scored = all
    .filter((item) => item.id !== entry.id)
    .map((item) => {
      const overlap = item.data.tags.filter((tag) => tagSet.has(tag)).length;
      return {
        item,
        score: overlap + (item.data.category === entry.data.category ? 2 : 0),
      };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);

  const merged = [...new Set([...sameCategory, ...scored])];
  return merged.slice(0, limit);
}

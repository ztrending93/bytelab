import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Collection `guides` — các bài tutorial thực chiến của ByteLab.
 * Vị trí file: `src/content.config.ts` (Astro 5+ tách khỏi `src/content/`).
 */
const guides = defineCollection({
  loader: glob({ base: './src/content/guides', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(90),
      description: z.string().max(220),
      /** Hộp đáp án trực diện 40–60 từ cho GEO — bắt buộc. */
      quickAnswer: z
        .string()
        .refine((value) => {
          const words = value.trim().split(/\s+/).filter(Boolean).length;
          return words >= 35 && words <= 75;
        }, 'quickAnswer phải nằm trong khoảng 35–75 từ (chuẩn GEO: 40–60 từ).'),
      category: z.enum(['n8n', 'Make', 'AI', 'Python', 'Automation']),
      publishedDate: z.coerce.date(),
      updatedDate: z.coerce.date(),
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
      tags: z.array(z.string()).default([]),
      difficulty: z.enum(['Cơ bản', 'Trung cấp', 'Nâng cao']).default('Cơ bản'),
      /** Số phút đọc ước tính; nếu bỏ trống sẽ tự tính trong GuideLayout. */
      readingTime: z.number().int().positive().optional(),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      downloadUrl: z.string().optional(),
      downloadLabel: z.string().optional(),
      fileSize: z.string().optional(),
      fileType: z.string().optional(),
      faqs: z
        .array(
          z.object({
            question: z.string(),
            answer: z.string(),
          }),
        )
        .default([]),
    }),
});

export const collections = { guides };

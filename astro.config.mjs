// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * Domain công khai của site: bytelab.vn
 * Có thể ghi đè bằng biến môi trường PUBLIC_SITE_URL (Cloudflare → Variables & Secrets),
 * hữu ích khi deploy preview trên *.pages.dev.
 */
const SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://bytelab.vn').replace(/\/$/, '');

if (process.env.NODE_ENV === 'production' && SITE_URL.includes('pages.dev')) {
  console.warn(
    `\n⚠ Đang build với domain tạm ${SITE_URL}.\n` +
      '  Nếu đây là bản production, đặt PUBLIC_SITE_URL=https://bytelab.vn để canonical/sitemap đúng.\n',
  );
}

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'ignore',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
});

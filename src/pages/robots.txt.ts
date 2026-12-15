import type { APIRoute } from 'astro';
import { site } from '../site.config';

/**
 * robots.txt sinh động để Sitemap URL luôn khớp domain thực tế
 * (SITE_URL lúc build), tránh trỏ nhầm về domain tạm.
 */
export const GET: APIRoute = ({ site: astroSite }) => {
  const base = (astroSite ?? new URL(site.url)).origin;

  const body = `User-agent: *
Allow: /

# Không index trang lỗi
Disallow: /404

# Sitemap
Sitemap: ${base}/sitemap-index.xml
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

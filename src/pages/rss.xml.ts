import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../site.config';

const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ site: astroSite }) => {
  const entries = await getCollection('guides', ({ data }) => !data.draft);
  const sorted = entries
    .sort((a, b) => b.data.updatedDate.getTime() - a.data.updatedDate.getTime())
    .slice(0, 30);

  const base = (astroSite ?? new URL(site.url)).href.replace(/\/$/, '');

  const items = sorted
    .map((entry) => {
      const url = `${base}/guides/${entry.id}/`;
      return `    <item>
      <title>${escape(entry.data.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escape(entry.data.description)}</description>
      <category>${escape(entry.data.category)}</category>
      <pubDate>${entry.data.publishedDate.toUTCString()}</pubDate>
      <dc:date>${entry.data.updatedDate.toISOString()}</dc:date>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escape(site.name)} — ${escape(site.tagline)}</title>
    <link>${base}/</link>
    <description>${escape(site.description)}</description>
    <language>vi</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${base}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

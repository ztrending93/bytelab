/**
 * Cấu hình trung tâm của ByteLab — nguồn dữ liệu duy nhất cho
 * metadata, điều hướng, footer và structured data.
 *
 * `url` mặc định là https://bytelab.vn, có thể ghi đè bằng PUBLIC_SITE_URL
 * (khớp với `site` trong astro.config.mjs). Không đặt secret ở đây.
 */
export const site = {
  name: 'ByteLab',
  tagline: 'Tự động hóa quy trình & Ứng dụng AI thực chiến',
  taglineEn: 'Automation & AI Technical Resource Platform',
  description:
    'ByteLab là thư viện hướng dẫn thực chiến về tự động hóa quy trình và ứng dụng AI: n8n, Make, Python, workflow mẫu và script tải về được, có số liệu kiểm chứng.',
  url: (import.meta.env.PUBLIC_SITE_URL || 'https://bytelab.vn').replace(/\/$/, ''),
  locale: 'vi_VN',
  lang: 'vi',
  email: 'hello@bytelab.vn',
  foundingYear: 2025,
  /**
   * Bật khi đã có mã AdSense thật. Khi `false`, mọi <AdSlot> không render gì
   * để trang không hiện khung "Quảng cáo" trống.
   */
  adsEnabled: false,
  social: [
    { label: 'GitHub', href: 'https://github.com/bytelab', icon: 'github' },
    { label: 'YouTube', href: 'https://youtube.com/@bytelab', icon: 'youtube' },
    { label: 'X', href: 'https://x.com/bytelab', icon: 'x' },
  ],
} as const;

export type CategoryKey = 'n8n' | 'Make' | 'AI' | 'Python' | 'Automation';

export interface CategoryMeta {
  key: CategoryKey;
  slug: string;
  label: string;
  short: string;
  description: string;
  icon: string;
}

export const categories: CategoryMeta[] = [
  {
    key: 'n8n',
    slug: 'n8n',
    label: 'n8n',
    short: 'Workflow tự host',
    description:
      'Hướng dẫn n8n từ A–Z: cài đặt, xây workflow, node tùy biến và xuất file JSON để import trong 2 phút.',
    icon: 'nodes',
  },
  {
    key: 'Make',
    slug: 'make',
    label: 'Make',
    short: 'Kịch bản no-code',
    description:
      'So sánh, tối ưu và debug kịch bản Make (Integromat): cách tiết kiệm credit (operations) và xử lý lỗi thực tế.',
    icon: 'flow',
  },
  {
    key: 'AI',
    slug: 'ai',
    label: 'AI',
    short: 'LLM & API',
    description:
      'Ứng dụng LLM thực chiến: prompt kỹ thuật, RAG, chạy mô hình cục bộ và chi phí API có số liệu đo được.',
    icon: 'spark',
  },
  {
    key: 'Python',
    slug: 'python',
    label: 'Python',
    short: 'Script & tooling',
    description:
      'Script Python tự động hóa tác vụ lặp lại: xử lý file, dữ liệu lớn, OCR và pipeline dữ liệu.',
    icon: 'terminal',
  },
  {
    key: 'Automation',
    slug: 'automation',
    label: 'Automation',
    short: 'Kiến trúc hệ thống',
    description:
      'Tư duy thiết kế hệ thống tự động hóa: webhook, hàng đợi, tác vụ định kỳ và giám sát lỗi.',
    icon: 'gear',
  },
];

export function getCategory(key: CategoryKey, exact = false): CategoryMeta {
  const found = categories.find((c) => (exact ? c.key === key : c.slug === key));
  return found ?? categories[0];
}

export const nav = [
  { href: '/guides', label: 'Hướng dẫn' },
  { href: '/resources', label: 'Tài nguyên' },
  { href: '/about', label: 'Giới thiệu' },
];

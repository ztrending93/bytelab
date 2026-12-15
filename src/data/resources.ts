export interface Resource {
  slug: string;
  title: string;
  description: string;
  url: string;
  category: 'n8n' | 'Make' | 'AI' | 'Python' | 'Automation';
  guideSlug?: string;
  guideTitle?: string;
  updated: string;
}

/**
 * Danh mục file tải về. File thật nằm trong `public/downloads/`.
 * Dung lượng và loại file được đọc trực tiếp từ file khi build
 * (xem `src/lib/files.ts`) — không cần khai báo tay.
 *
 * Khi thêm tài nguyên: đặt file vào public/downloads, thêm mục ở đây và
 * trỏ `downloadUrl` trong frontmatter bài viết tương ứng.
 */
export const resources: Resource[] = [
  {
    slug: 'website-0d-starter',
    title: 'website-0d-starter.zip',
    description:
      'Bộ khung website Astro tối giản để chạy miễn phí trên Cloudflare Pages: trang chủ tự liệt kê bài, bài mẫu Markdown, favicon, robots.txt, _headers, .nvmrc và canonical theo PUBLIC_SITE_URL. Đã build thử trên Node 22.',
    url: '/downloads/website-0d-starter.zip',
    category: 'Automation',
    guideSlug: 'tao-website-0d-astro-cloudflare-pages',
    guideTitle: 'Tạo website với chi phí 0đ, không thể đơn giản hơn: Astro, GitHub và Cloudflare Pages',
    updated: '2026-12-15',
  },
  {
    slug: 'tong-hop-hoa-don-xml',
    title: 'tong-hop-hoa-don-xml.py',
    description:
      'Script Python tổng hợp hóa đơn điện tử XML (cả file ZIP) ra 3 file CSV cho Excel: bảng hóa đơn, chi tiết dòng hàng và cảnh báo trùng, lệch tiền, file lỗi. Chỉ dùng thư viện chuẩn, có lệnh tạo dữ liệu mẫu.',
    url: '/downloads/tong-hop-hoa-don-xml.py',
    category: 'Python',
    guideSlug: 'python-tong-hop-hoa-don-dien-tu-xml',
    guideTitle: 'Cách dùng Python tổng hợp hàng loạt hóa đơn điện tử XML ra Excel',
    updated: '2026-12-15',
  },
  {
    slug: 'n8n-bao-cao-ai',
    title: 'n8n-workflow-bao-cao-ai.json',
    description:
      'Workflow n8n 6 node: nhận lịch chạy hằng ngày, đọc đơn hàng từ Google Sheets, tính KPI bằng Code node, để AI viết nhận xét, ghi báo cáo và gửi Telegram.',
    url: '/downloads/n8n-workflow-bao-cao-ai.json',
    category: 'n8n',
    guideSlug: 'tu-dong-hoa-bao-cao-excel-google-sheets-voi-ai',
    guideTitle: 'Cách tự động hóa báo cáo Excel/Google Sheets bằng AI',
    updated: '2026-12-10',
  },
  {
    slug: 'batch-rename-ai',
    title: 'batch-rename-ai.py',
    description:
      'Script Python đổi tên hàng loạt file theo nội dung/metadata, mặc định dry-run, chống ghi đè, có log CSV và lệnh hoàn tác.',
    url: '/downloads/batch-rename-ai.py',
    category: 'Python',
    guideSlug: 'python-doi-ten-file-hang-loat',
    guideTitle: 'Cách dùng Python + AI tự động hóa tổng hợp và đổi tên file hàng loạt',
    updated: '2026-12-08',
  },
  {
    slug: 'prompt-bao-cao-tuan',
    title: 'prompt-bao-cao-tuan.txt',
    description:
      'Bộ prompt tóm tắt báo cáo tuần: trích KPI, phát hiện bất thường, đề xuất một hành động — kèm ví dụ output tốt/xấu và bảng biến cần tính trước.',
    url: '/downloads/prompt-bao-cao-tuan.txt',
    category: 'AI',
    guideSlug: 'tu-dong-hoa-bao-cao-excel-google-sheets-voi-ai',
    guideTitle: 'Cách tự động hóa báo cáo Excel/Google Sheets bằng AI',
    updated: '2026-12-10',
  },
  {
    slug: 'telegram-ai-bot',
    title: 'telegram-ai-bot.py',
    description:
      'Bot Telegram trả lời bằng AI: lọc chat_id, giới hạn tần suất, cắt độ dài đầu vào, ghi log lỗi ra file và hỗ trợ chia tin nhắn dài.',
    url: '/downloads/telegram-ai-bot.py',
    category: 'AI',
    guideSlug: 'telegram-bot-ai-thong-bao-tu-dong',
    guideTitle: 'Cách kết nối Telegram Bot với AI để nhận thông báo tự động',
    updated: '2026-12-06',
  },
  {
    slug: 'cloudflared-config',
    title: 'cloudflared-config.yml',
    description:
      'Cấu hình Cloudflare Tunnel mẫu: tách route webhook công khai và dashboard nội bộ sau Access, kèm rule 404 cuối và ghi log.',
    url: '/downloads/cloudflared-config.yml',
    category: 'Automation',
    guideSlug: 'cloudflare-tunnel-cong-cu-noi-bo',
    guideTitle: 'Hướng dẫn dùng Cloudflare Tunnel đưa công cụ nội bộ ra Internet an toàn',
    updated: '2026-12-05',
  },
  {
    slug: 'render-video',
    title: 'render-video.sh',
    description:
      'Script render video dọc 9:16 bằng FFmpeg: kiểm tra audio/ảnh nền trước, đốt phụ đề có viền, xuất H.264 yuv420p faststart.',
    url: '/downloads/render-video.sh',
    category: 'AI',
    guideSlug: 'tao-video-ngan-ai-ffmpeg',
    guideTitle: 'Cách tự động hóa tạo video ngắn bằng AI và FFmpeg',
    updated: '2026-12-03',
  },
];

export function getResourceByUrl(url: string): Resource | undefined {
  return resources.find((r) => r.url === url);
}

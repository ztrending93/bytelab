# ByteLab

Website chuyên sâu về **Automation & AI Tutorials**, tối ưu **GEO** (Generative Engine
Optimization) và hướng tới kiếm tiền qua Google AdSense, affiliate và digital products.

- **Framework:** Astro 7 (TypeScript strict) + Tailwind CSS 4 + MDX + sitemap
- **Hosting:** Cloudflare Pages (site tĩnh, không framework JS phía client)
- **Font:** Plus Jakarta Sans (heading), Inter (body), JetBrains Mono (code) — self-host qua
  `@fontsource-variable`, không gọi Google Fonts

Blueprint đầy đủ về brand, chiến lược GEO và cụm chủ đề nằm ở [`plan.md`](./plan.md).

## Lệnh thường dùng

| Lệnh | Tác dụng |
| --- | --- |
| `npm run dev` | Dev server tại `localhost:4321` |
| `npm run build` | Build production vào `dist/` |
| `npm run preview` | Preview bản build |
| `npm run check` | Kiểm tra TypeScript + Astro |
| `npx astro dev --background` | Chạy dev server nền (`astro dev status` / `stop` / `logs`) |
| `node scripts/check-links.mjs` | Quét liên kết nội bộ sau khi build |
| `node scripts/generate-brand-assets.mjs` | Tạo lại icon/PWA/OG image từ SVG |

## Cấu trúc

```text
src/
├── content.config.ts        # Schema collection `guides` (zod v4)
├── content/guides/*.mdx     # Bài viết
├── site.config.ts           # Brand, category, nav — nguồn dữ liệu duy nhất
├── data/resources.ts        # Danh mục file tải về (map tới public/downloads)
├── lib/
│   ├── guides.ts            # Truy vấn, sắp xếp, liên quan, thời gian đọc
│   └── files.ts             # Đọc dung lượng/loại file thật khi build
├── components/
│   ├── Header.astro, Footer.astro, Logo.astro, CategoryBadge.astro
│   ├── AnswerBox.astro      # Hộp đáp án 40–60 từ (GEO), viền trái #FF6843
│   ├── CodeCopy.astro       # Khối code + nút Copy (JS tối thiểu)
│   ├── ResourceCard.astro   # Thẻ tải file
│   ├── GuideCard.astro      # Thẻ bài viết
│   └── AdSlot.astro         # Khung AdSense chống CLS (min-height cố định)
├── layouts/
│   ├── BaseLayout.astro     # <head>, SEO/OG, Organization + WebSite JSON-LD
│   └── GuideLayout.astro    # TOC, JSON-LD TechArticle/HowTo/FAQ/Breadcrumb, sidebar
└── pages/
    ├── index.astro, about.astro, 404.astro, resources.astro, rss.xml.ts
    ├── guides/index.astro, guides/[slug].astro
    └── categories/[category].astro
brand/                       # File nguồn logo (KHÔNG dùng trực tiếp trên web)
├── favicon.png              # Badge biểu tượng → favicon, app icon
├── logo.png                 # Logo dọc: mark trên, chữ dưới
├── logo-ngang.png           # Lockup ngang: mark trái, chữ phải (Header)
├── logo_slogan.png          # Lockup ngang + slogan (nguồn OG image)
└── brand.png                # Ảnh brand gốc
public/
├── brand/                   # Asset sinh tự động — không sửa tay
└── downloads/               # File thật: .json, .py, .txt, .yml, .sh
```

## Logo & favicon

Asset trong `public/brand/` và các file favicon đều được **sinh tự động** từ 4 file nguồn
trong `brand/`. Không sửa trực tiếp file trong `public/` — chúng sẽ bị ghi đè.

```
node scripts/generate-brand-assets.mjs
```

Script này xử lý:

| Nguồn | Sinh ra |
| --- | --- |
| `brand/favicon.png` | `icon-512`, `icon-192`, `icon-512-maskable`, `apple-touch-icon`, `favicon.ico`, `favicon.svg`, `favicon-{16,32,48}.png` |
| `brand/logo-ngang.png` | `logo-lockup.png`, `logo-lockup@2x.png`, `logo-lockup@3x.png` |
| `brand/logo.png` | `logo-vertical.png`, `logo-mark.png` |
| `brand/logo_slogan.png` | `og-default.png` (1200×630) |

Lưu ý về file nguồn: cả 4 file có **watermark 48×48 ở góc phải dưới**. Script tự xoá vùng đó
(52×52 px) trước khi trim. Nếu thay file nguồn mới không có watermark, vẫn chạy được — vùng xoá
sẽ rơi vào phần trong suốt.

Đổi logo: thay file trong `brand/`, chạy lại script, kiểm tra `logo-mark.png` (mark phải nằm
trong vòng an toàn 80% của canvas cho maskable icon).

Header/Footer dùng component `Logo.astro` (`variant="lockup"`), không hardcode SVG.

## Thêm một bài viết

1. Tạo `src/content/guides/<slug>.mdx`. `slug` trong URL chính là tên file.
2. Frontmatter bắt buộc:

```yaml
---
title: 'Tiêu đề tối đa 90 ký tự'
description: 'Mô tả 1–2 câu, tối đa 220 ký tự'
quickAnswer: 'Đáp án trực diện 40–60 từ cho GEO (schema chặn ngoài 35–75 từ)'
category: 'n8n' | 'Make' | 'AI' | 'Python' | 'Automation'
publishedDate: 2026-12-10
updatedDate: 2026-12-10
featured: false
difficulty: 'Cơ bản' | 'Trung cấp' | 'Nâng cao'
tags: ['n8n']
---
```

3. Tùy chọn: `downloadUrl` + `downloadLabel` (file phải nằm trong `public/downloads/`),
   `faqs` (xuất `FAQPage` JSON-LD), `readingTime` (mặc định tự ước lượng).
4. Chạy `npm run check` và `npm run build`.

## Thêm một tài nguyên tải về

1. Đặt file vào `public/downloads/`.
2. Thêm mục vào `src/data/resources.ts` (dung lượng tự đọc từ file).
3. Trỏ `downloadUrl` trong frontmatter bài viết nếu muốn hiện thẻ tải xuống trong bài.

## Ghi chú kỹ thuật

- **Content Collections dùng `src/content.config.ts`** (không phải `src/content/config.ts`),
  loader `glob()` từ `astro/loaders`, validator từ `astro/zod`.
- **Không có JS framework.** Tương tác duy nhất: nút Copy (CodeCopy) và scroll-spy TOC
  (IntersectionObserver trong `GuideLayout`).
- **`AdSlot` giữ chỗ bằng `min-height`** theo từng định dạng để CLS = 0; thay placeholder bằng
  `<ins class="adsbygoogle">` khi có mã AdSense.
- **Domain lấy từ biến môi trường `PUBLIC_SITE_URL`** (mặc định `https://bytelab.vn`).
  Canonical, sitemap, RSS, OG và `robots.txt` đều sinh theo biến này — đặt một lần khi deploy,
  không sửa file.
- **`robots.txt` là route động** (`src/pages/robots.txt.ts`), không còn file tĩnh trong `public/`.

## Publish

Hướng dẫn deploy đầy đủ: [`DEPLOY.md`](./DEPLOY.md).

Tóm tắt nhanh:

```sh
npm run verify           # check + build + quét link → phải pass
npm run deploy           # build lại với PUBLIC_SITE_URL, đẩy lên Cloudflare Pages
```

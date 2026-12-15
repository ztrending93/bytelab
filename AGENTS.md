# ByteLab — Hướng dẫn cho AI Agent

Tài liệu vận hành repo này. Blueprint thương hiệu & chiến lược nội dung đầy đủ: [`plan.md`](./plan.md).

## Development

Khi khởi động dev server, dùng background mode:

```
astro dev --background
```

Quản lý server nền bằng `astro dev stop`, `astro dev status`, `astro dev logs`.

Kiểm tra trước khi kết thúc một thay đổi:

```
npm run check        # TypeScript strict + Astro diagnostics — phải 0 lỗi
npm run build        # build production — phải thành công
node scripts/check-links.mjs   # quét liên kết nội bộ trong dist/
```

## Quy ước bắt buộc

- **Astro 7 + Tailwind 4.** Tailwind cấu hình qua CSS (`@theme` trong `src/styles/global.css`),
  không có `tailwind.config.js`. Token: `byte-navy` `#1A233A`, `lab-coral` `#FF6843`,
  `slate-gray` `#475569`, `off-white` `#F8FAFC`, `card` `#FFFFFF`; font `font-heading`,
  `font-sans`, `font-mono`.
- **Content Collections:** khai báo ở `src/content.config.ts`, loader `glob()` từ `astro/loaders`,
  schema từ `astro/zod`. Không dùng API cũ `src/content/config.ts`.
- **Bài viết MDX** (`src/content/guides/<slug>.mdx`): `quickAnswer` phải 40–60 từ (schema chặn
  ngoài 35–75), có ngày `updatedDate`, tiêu đề H2/H3 rõ ràng để sinh TOC.
- **Hình ảnh minh họa trong MDX:** không đặt khối `<CodeCopy>` — dùng code fence chuẩn
  (` ```lang `) để Shiki render + CSS lo style. `CodeCopy` chỉ dùng trong `.astro` nếu cần.
- **Không thêm framework JS** (React/Vue/Svelte) trừ khi thật cần hydrate; mặc định HTML/CSS +
  script nhỏ trong `.astro`.
- **AdSlot** phải giữ `min-height` để CLS = 0 — không bỏ wrapper khi gắn AdSense.
- **File tải về** nằm trong `public/downloads/`, đăng ký ở `src/data/resources.ts`. Không chứa
  API key/token; mọi chỗ cần credential đánh dấu `THAY_BANG_...`.
- **Không tự ý nâng cấp dependency** hoặc thêm thư viện nặng.

## Tài liệu Astro

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

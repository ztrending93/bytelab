# ByteLab — Project Blueprint & AI Agent Instructions

Tài liệu hướng dẫn dự án dành cho **ByteLab** (website chuyên sâu về **Automation & AI Tutorials**, tối ưu **GEO** — Generative Engine Optimization, hướng tới kiếm tiền qua **Google AdSense**, **Affiliate Marketing**, và **Digital Products/Templates**). Đặt file này tại thư mục gốc dự án để AI Coding Agent đọc và bám sát kiến trúc.

---

## 1. Brand Identity & Design System

* **Brand Name:** `ByteLab` (luôn dùng dạng số ít, viết hoa chữ `B` và `L`; khi hiển thị hai màu trên giao diện/logo: `Byte` màu chủ đạo tối, `Lab` màu nhấn).
* **Tagline:** *Tự động hóa quy trình & Ứng dụng AI thực chiến* (hoặc *Automation & AI Technical Resource Platform*).
* **Color Palette:**
  * **Byte Navy (Primary / Text / Dark UI):** `#1A233A`
  * **Lab Coral (Accent / CTAs / Highlights):** `#FF6843`
  * **Slate Gray (Secondary Text / Borders):** `#475569`
  * **Soft Off-White (Web Background):** `#F8FAFC`
  * **Card Surface:** `#FFFFFF`
* **Typography (Google Fonts):**
  * **Headings (`H1`–`H3`):** `Plus Jakarta Sans` (Bold / 700)
  * **Body Text:** `Inter` (Regular / 400, Medium / 500)
  * **Code / Prompts / Technical Badges:** `JetBrains Mono`

---

## 2. Tech Stack & Deployment

* **Framework:** **Astro** (TypeScript strict) + **Tailwind CSS** + **MDX** (`@astrojs/mdx`, `@astrojs/sitemap`).
* **Hosting:** **Cloudflare Pages** (tĩnh mặc định, tối ưu tốc độ tải trang và điểm Core Web Vitals / CLS).
* **Nguyên tắc hiệu năng & quảng cáo:**
  * Hạn chế JavaScript phía client; chỉ hydrate component khi thực sự cần tương tác.
  * Mọi khung quảng cáo (`AdSlot`) phải có kích thước / `min-height` giữ chỗ rõ ràng để tránh nhảy layout (`CLS = 0`).

---

## 3. GEO Strategy & Content Standards

Mục tiêu nội dung không chỉ là SEO từ khóa mà còn là **Information Gain** (số liệu test thật, case study, workflow `.json`, script `.py`/`.gs`, bảng so sánh định lượng) và dễ được công cụ tìm kiếm AI trích dẫn:

1. **Hộp đáp án trực diện (40–60 từ):** Ngay sau `H1` (sapo) và ngay dưới các heading câu hỏi/chủ đề chính (`H2`/`H3`), có đoạn trả lời ngắn gọn, trọn vẹn ý, giàu thực thể (`Entity`) và con số cụ thể trong khoảng **40–60 từ** trước khi đi vào chi tiết.
2. **Định dạng dễ quét & trích dẫn:** Bảng so sánh tiêu chí rõ ràng, danh sách gạch đầu dòng, các bước đánh số, khối code có nút copy nhanh.
3. **Structured Data (`JSON-LD`):** Tự động sinh schema phù hợp (`TechArticle`, `HowTo`, `FAQPage`, `BreadcrumbList`, `Organization`/`WebSite`) trong layout bài viết.
4. **Cập nhật định kỳ:** Hiển thị rõ ngày cập nhật (`updatedDate`) và rà soát định kỳ 3–6 tháng/lần cho các bài trụ cột.

---

## 4. Recommended Directory Structure

```text
bytelab/
├── PROJECT_GUIDE.md          # File hướng dẫn này
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── public/
│   ├── brand/                # Logo SVG (light/dark), favicon, OG image
│   └── downloads/            # File thực chiến: *.json, *.py, *.gs, *.csv, *.xlsx
├── src/
│   ├── content/
│   │   ├── config.ts         # Định nghĩa schema Content Collections cho `guides`
│   │   └── guides/           # Các bài hướng dẫn định dạng .mdx
│   ├── components/
│   │   ├── Header.astro
│   │   ├── Footer.astro
│   │   ├── AnswerBox.astro   # Hộp tóm tắt 40–60 từ (viền trái #FF6843)
│   │   ├── ResourceCard.astro# Thẻ tải file workflow/script/template
│   │   ├── CodeCopy.astro    # Khối code JetBrains Mono + nút Copy
│   │   └── AdSlot.astro      # Khung giữ chỗ AdSense chống CLS
│   ├── layouts/
│   │   ├── BaseLayout.astro
│   │   └── GuideLayout.astro # Layout bài viết + TOC + JSON-LD Schema
│   ├── styles/
│   │   └── global.css
│   └── pages/
│       ├── index.astro
│       ├── guides/
│       │   └── [slug].astro
│       └── resources.astro
```

---

## 5. Content Collection Schema (`src/content/config.ts`)

Khi AI Agent tạo schema cho collection `guides`, đảm bảo tối thiểu các trường sau:

* `title`: string
* `description`: string
* `quickAnswer`: string (tóm tắt trực diện 40–60 từ cho GEO)
* `category`: `'n8n' | 'Make' | 'AI' | 'Python' | 'Automation'`
* `publishedDate`: date
* `updatedDate`: date
* `featured`: boolean (mặc định `false`)
* `downloadUrl`: string (tùy chọn, trỏ tới `/downloads/...`)
* `downloadLabel`: string (tùy chọn)
* `fileSize`: string (tùy chọn)
* `faqs`: array of `{ question: string, answer: string }` (tùy chọn, dùng để xuất `FAQPage` JSON-LD)

---

## 6. Target Topic Cluster (10 Core Keywords)

1. **So sánh n8n và Make (Integromat): Nên chọn công cụ nào?** *(Pillar)*
2. **Cách tự động hóa báo cáo Excel/Google Sheets bằng AI**
3. **Hướng dẫn tạo luồng tự động đăng bài đa kênh với n8n**
4. **Cách kết nối Telegram Bot với AI để nhận thông báo tự động**
5. **Cách dùng AI phân tích dữ liệu từ file CSV lớn**
6. **So sánh chi phí và tốc độ các AI API phổ biến**
7. **Cách dùng Python + AI tự động hóa tổng hợp và đổi tên file hàng loạt**
8. **Cách chạy mô hình AI cục bộ (Local LLM) trên máy RAM thấp**
9. **Cách tự động hóa tạo video ngắn bằng AI và FFmpeg**
10. **Hướng dẫn dùng Cloudflare Tunnel đưa công cụ nội bộ ra Internet an toàn**

---

## 7. AI Agent Execution Rules

* Luôn dùng TypeScript strict và Tailwind CSS đúng bảng màu ByteLab (`#1A233A`, `#FF6843`, `#475569`, `#F8FAFC`, `#FFFFFF`).
* Không tự ý thêm thư viện nặng nếu Astro + Tailwind giải quyết được gọn gàng.
* Khi tạo hoặc sửa bài viết `.mdx`, luôn kiểm tra có `quickAnswer` (40–60 từ), mục lục rõ ràng, và tài nguyên tải về (nếu có) được đặt đúng trong `public/downloads/`.
* Sau mỗi thay đổi code, chạy kiểm tra build (`npm run build`) để đảm bảo không lỗi TypeScript, MDX hoặc liên kết.
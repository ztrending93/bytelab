# Publish — đưa ByteLab lên Internet

Site này là **Astro static** — build ra HTML/CSS/JS tĩnh, không có server, không có database.
Vì vậy mọi nền tảng hosting static đều chạy được; tài liệu này dùng **Cloudflare Pages** (miễn phí,
CDN toàn cầu, SSL tự động) đúng như blueprint trong `plan.md`.

> **Trạng thái:** chưa publish. Thư mục này chưa phải git repo và chưa có domain riêng.

---

## 0. Kiểm tra trước khi publish

Chạy toàn bộ cổng kiểm tra một lệnh:

```sh
npm run verify
```

Lệnh này chạy lần lượt:

1. `astro check` — TypeScript strict + diagnostics Astro (phải **0 lỗi**).
2. `astro build` — build production ra `dist/` (phải **thành công**).
3. `node scripts/check-links.mjs` — quét mọi `href="/..."` trong `dist/`, báo liên kết hỏng.

Build sạch hiện tại: **21 trang, ~1.6 MB, 0 lỗi, 0 liên kết hỏng.**

### Việc bắt buộc trước khi deploy

**Đặt `PUBLIC_SITE_URL`.** Đây là biến duy nhất quyết định URL trong canonical, sitemap, RSS,
OG image và `robots.txt`.

Mặc định trong code đã là `https://bytelab.vn`, nên build local không cần đặt gì. Chỉ cần đặt
biến khi build cho **preview** (`*.pages.dev`), hoặc khi bạn đổi domain.

```sh
# Build với domain khác (ví dụ preview)
PUBLIC_SITE_URL=https://preview.bytelab.pages.dev npm run build   # bash / macOS / Linux
$env:PUBLIC_SITE_URL='https://preview.bytelab.pages.dev'; npm run build   # PowerShell
```

Trên CI (Cloudflare dashboard) thì đặt ở **Variables & Secrets** — xem mục 2.

---

## 1. Chuẩn bị git repo

Deploy qua Git giúp mỗi lần `git push` tự động build + deploy, và có preview URL cho mọi
nhánh. Đây là cách nên dùng cho site có nhiều bài viết.

### 1.1. Repo đã được khởi tạo sẵn

Repo local đã có commit đầu trên nhánh `main`. Kiểm tra:

```sh
git log --oneline -1
git status --short      # phải trống
```

`.gitignore` loại đúng các thư mục không cần đưa lên: `dist/`, `node_modules/`, `.astro/`,
`.wrangler/`, `.env*`, `.preview/`.

> Thư mục `brand/` (**6.8 MB** file PNG nguồn) **được** commit — đây là nguồn để sinh lại
> logo/favicon. Không đưa vào sẽ mất khả năng tái tạo asset.

### 1.2. Đẩy lên GitHub

Repo: **public**, tên `bytelab`.

```sh
gh auth login                     # đăng nhập một lần
gh repo create bytelab --public --source=. --remote=origin --push
```

Nếu không dùng `gh`:

```sh
# Tạo repo rỗng trên github.com (KHÔNG thêm README/gitignore)
git remote add origin https://github.com/<username>/bytelab.git
git push -u origin main
```

---

## 2. Deploy bằng Cloudflare Pages + GitHub

### 2.1. Kết nối repo

1. Vào [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create**.
2. Chọn tab **Pages** → **Connect to Git**.
3. Cấp quyền cho Cloudflare đọc repo, chọn repo `bytelab`.

> Cloudflare hiện khuyến nghị **Workers** cho dự án mới. Với site tĩnh như ByteLab, Pages vẫn
> hoạt động đầy đủ và đơn giản hơn. Nếu bạn muốn đi theo hướng Workers, xem mục 5.

### 2.2. Build settings

| Trường | Giá trị |
| --- | --- |
| Framework preset | **Astro** |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (mặc định) |

### 2.3. Environment variables

Trong **Settings → Variables and Secrets**, thêm:

| Biến | Giá trị | Ghi chú |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | `https://bytelab.vn` | Domain thật. Không có dấu `/` cuối. |
| `NODE_VERSION` | `22` | Astro 7 cần Node ≥ 22.23.4. |

Đặt cho **cả Production và Preview**. Với preview, Cloudflare tự dùng domain
`*.pages.dev` — nếu muốn canonical của preview trỏ đúng, tạo biến `PUBLIC_SITE_URL` riêng
trong phạm vi **Preview** với giá trị preview URL.

### 2.4. Deploy lần đầu

Bấm **Save and Deploy**. Cloudflare sẽ:
- clone repo,
- chạy `npm run build` (tự `npm install` trước),
- upload `dist/` lên CDN.

Lần đầu mất 2–4 phút. Xong sẽ có URL `https://bytelab.pages.dev`.

### 2.5. Từ đó trở đi

```sh
git add .
git commit -m "Thêm bài hướng dẫn mới"
git push
```

Mỗi push lên `main` → deploy production. Mỗi push lên nhánh khác → preview URL riêng
(dạng `https://<branch>.bytelab.pages.dev`) để xem trước khi merge.

---

## 3. Deploy trực tiếp bằng Wrangler (không cần Git)

Dùng khi bạn chỉ muốn đẩy nhanh bản build hiện tại từ máy local.

### 3.1. Đăng nhập một lần

```sh
npx wrangler login
```

Trình duyệt mở ra, chọn tài khoản Cloudflare và cấp quyền.

### 3.2. Deploy

```sh
npm run deploy
```

Script này chạy `verify` (check + build + quét link) rồi
`wrangler pages deploy dist --project-name bytelab`.

Lần đầu, Wrangler sẽ hỏi tạo project tên `bytelab` mới — chọn **Create a new project**.
Lần sau nó đẩy thẳng lên project đó.

Deploy nhánh thử nghiệm (không ghi đè production):

```sh
npm run deploy:preview
```

> **Lưu ý:** deploy trực tiếp bằng Wrangler **bỏ qua** biến môi trường đặt trên dashboard.
> Nhớ đặt `PUBLIC_SITE_URL` trong shell trước khi chạy, nếu không canonical sẽ trỏ về
> `bytelab.pages.dev`.

---

## 4. Gắn domain riêng

Gắn domain **sau** khi đã có deployment chạy được, để tránh DNS trỏ vào chỗ chưa có gì.

### 4.1. Nếu domain nằm trên Cloudflare (khuyến nghị)

1. **Workers & Pages** → project `bytelab` → **Custom domains** → **Set up a domain**.
2. Nhập `bytelab.vn` và `www.bytelab.vn`.
3. Cloudflare tự tạo bản ghi DNS và cấp chứng chỉ TLS (Let's Encrypt). Chờ 1–5 phút.
4. Chọn domain chính (thường chọn bản không có `www`) — bản còn lại sẽ redirect 301 về nó.

### 4.2. Nếu domain ở nhà cung cấp khác

Thêm bản ghi tại nhà cung cấp DNS:

| Loại | Tên | Giá trị |
| --- | --- | --- |
| CNAME | `www` | `bytelab.pages.dev` |
| A / ALIAS | `@` | Dùng **CNAME flattening** nếu nhà cung cấp hỗ trợ; nếu không, chuyển NS sang Cloudflare |

Chờ DNS propagate (5 phút → 48 giờ) rồi thêm domain trong dashboard như mục 4.1.

### 4.3. Sau khi gắn domain — bắt buộc làm lại

1. Đặt `PUBLIC_SITE_URL=https://bytelab.vn` trong Environment Variables.
2. **Retry deployment** (Deployments → ⋯ → Retry) để build lại với biến mới.
3. Kiểm tra:

```sh
curl -s https://bytelab.vn/robots.txt
curl -s https://bytelab.vn/sitemap-index.xml
```

Cả hai phải chứa `https://bytelab.vn`, không phải `bytelab.pages.dev`.

---

## 5. (Tùy chọn) Đi theo Workers thay vì Pages

Cloudflare đang chuyển khuyến nghị sang Workers. Với site tĩnh, khác biệt chủ yếu là công cụ:

```sh
npm install -D cf
npx cf auth login
npx cf deploy
```

Cần file `cloudflare.config.ts` khai báo `worker.name` và `worker.compatibilityDate`.
Chưa cấu hình trong repo này vì Pages đã đáp ứng đủ; chỉ chuyển khi Cloudflare ngừng hỗ trợ Pages.

---

## 6. Checklist sau khi publish

Chạy từng mục, đánh dấu khi xong:

- [ ] `npm run verify` pass ở máy local
- [ ] Deployment trên Cloudflare báo **Success**
- [ ] Trang chủ mở được, không lỗi console
- [ ] `robots.txt` và `sitemap-index.xml` chứa **domain thật**
- [ ] Favicon hiển thị đúng trên tab trình duyệt
- [ ] OG image đúng khi share link (thử [opengraph.xyz](https://www.opengraph.xyz))
- [ ] Kiểm tra mobile trên điện thoại thật, không chỉ DevTools
- [ ] Submit sitemap lên [Google Search Console](https://search.google.com/search-console)
- [ ] Submit sitemap lên [Bing Webmaster Tools](https://www.bing.com/webmasters)
- [ ] Cài Google Analytics / Cloudflare Web Analytics (tùy chọn)
- [ ] Gắn mã AdSense khi có — **giữ nguyên wrapper `AdSlot`** để không mất chỗ chống CLS

---

## 7. Sự cố thường gặp

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Build fail: `Node version` | Cloudflare dùng Node 18 mặc định | Đặt `NODE_VERSION=22` |
| Build fail: `astro: not found` | Thiếu `npm install` | Xóa `node_modules` trong cache, retry deploy |
| 404 toàn bộ sau khi gắn domain | Build output sai thư mục | Kiểm tra là `dist`, không phải `dist/client` |
| Canonical trỏ `pages.dev` | `PUBLIC_SITE_URL` chưa đặt hoặc chưa retry deploy | Đặt biến → **Retry deployment** |
| CSS không load | `base` sai hoặc thiếu file trong `dist` | Kiểm tra `dist/_astro/` có file `.css` |
| Sitemap rỗng | `site` chưa đặt trong `astro.config.mjs` | Đã xử lý qua `PUBLIC_SITE_URL` |
| Preview deploy ghi đè production | Push nhầm lên `main` | Dùng nhánh riêng; preview có URL khác |
| Font tiếng Việt bị lỗi dấu | Font thiếu subset `vietnamese` | Đã self-host qua `@fontsource-variable`; kiểm tra `dist/_astro/*.woff2` |

---

## 8. Chi phí

Với site tĩnh như ByteLab, gói **Free** của Cloudflare Pages là đủ:

| Hạng mục | Free tier |
| --- | --- |
| Build | 500 build/tháng |
| Băng thông | Không giới hạn |
| Số trang | Không giới hạn |
| SSL | Miễn phí, tự động |
| Custom domain | Không giới hạn |

Chi phí duy nhất là **tên miền** (~10–15 USD/năm). AdSense có thể bắt đầu đăng ký khi site
có nội dung ổn định và đã có domain riêng.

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
| `TELEGRAM_BOT_TOKEN` | token từ @BotFather | **Secret.** Dùng cho Pages Function `functions/api/lien-he.ts`: form ở `/services` gửi tới `/api/lien-he`, function nhắn Telegram cho chủ site. Thiếu biến → form hiện nội dung để sao chép hoặc gửi email. Đổi secret thì phải deploy lại. |
| `TELEGRAM_CHAT_ID` | chat id của bạn | **Secret** (hoặc Text). Lấy ở `https://api.telegram.org/bot<TOKEN>/getUpdates` sau khi đã bấm Start với bot. |
| `TURNSTILE_SECRET_KEY` | secret key của widget Turnstile | **Secret.** Chống bot cho form ở `/services`. Lấy ở Cloudflare → **Turnstile** → widget *ByteLab form lien he*. Thiếu biến → function bỏ qua bước xác minh. Đổi secret thì phải deploy lại. |
| `PUBLIC_TURNSTILE_SITE_KEY` | *(tùy chọn)* | Site key công khai, mặc định đã có trong `src/pages/services.astro`. Chỉ đặt khi đổi widget. Widget chỉ chạy trên `bytelab.vn`; trên `*.pages.dev` form chuyển sang sao chép / gửi email. |
| `PUBLIC_WEBHOOK_URL` | *(tùy chọn, thường để trống)* | Chỉ đặt nếu muốn form gửi sang webhook khác (ví dụ n8n) thay cho `/api/lien-he`. Form POST dạng form-urlencoded; webhook phải cho phép CORS từ `https://bytelab.vn`. Biến nhúng lúc build. |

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

## 4. Gắn domain riêng — bytelab.vn

Gắn domain **sau** khi đã có deployment chạy được, để tránh DNS trỏ vào chỗ chưa có gì.

### 4.1. Tình trạng domain hiện tại

Kiểm tra ngày 15/12/2026:

| Hạng mục | Trạng thái |
| --- | --- |
| Đăng ký | ✓ Đã đăng ký |
| Nameserver | `ns1.zonedns.vn`, `ns2`, `ns3`, `ns4` (DNS mặc định VNNIC) |
| Bản ghi A (apex) | ✗ **Chưa có** |
| Bản ghi A (`www`) | ✗ **Chưa có** |

Nghĩa là domain đã sống nhưng **chưa trỏ đi đâu**. Phải thêm bản ghi DNS thì mới truy cập được.

### 4.2. Cloudflare + nameserver VNNIC (trường hợp của bạn)

`.vn` không cho trỏ nameserver sang Cloudflare miễn phí như `.com` — nhưng **không cần**. Có
hai cách, chọn một:

**Cách A — Giữ nameserver VNNIC, thêm bản ghi trỏ thẳng (nhanh nhất)**

Vào trang quản lý DNS của nhà đăng ký (nơi bạn mua `bytelab.vn`, thường là Zonedns/VNNIC):

| Loại | Tên | Giá trị | TTL |
| --- | --- | --- | --- |
| CNAME | `www` | `bytelab.pages.dev` | 3600 |

Với apex (`bytelab.vn`), CNAME thường bị chặn. Dùng **Cloudflare Pages** thì cách chuẩn là
chuyển nameserver sang Cloudflare, hoặc dùng bản ghi `A` trỏ tới IP Pages (không khuyến nghị —
IP có thể đổi).

**Cách B — Chuyển nameserver sang Cloudflare (khuyến nghị, làm một lần)**

1. Trong Cloudflare: **Add a site** → nhập `bytelab.vn` → chọn gói **Free**.
2. Cloudflare cấp 2 nameserver, ví dụ `ada.ns.cloudflare.com`, `bob.ns.cloudflare.com`.
3. Vào nhà đăng ký `.vn`, thay 4 nameserver `ns*.zonedns.vn` bằng 2 nameserver Cloudflare.
4. Chờ VNNIC cập nhật (thường 1–24 giờ, có thể tới 48 giờ).
5. Khi Cloudflare báo **Active**, vào **Workers & Pages** → project `bytelab` →
   **Custom domains** → **Set up a domain** → nhập `bytelab.vn` và `www.bytelab.vn`.
6. Cloudflare tự tạo bản ghi, cấp TLS và bật CDN. Chờ 1–5 phút.

Với Cách B, bạn có thêm lợi ích: CDN, cache, analytics miễn phí, và có thể bật
**Always Use HTTPS** + **Automatic HTTPS Rewrites**.

### 4.3. Kiểm tra DNS đã đúng chưa

```sh
# Phải thấy bản ghi A hoặc CNAME trỏ về Cloudflare / pages.dev
curl -s -H 'accept: application/dns-json' \
  'https://cloudflare-dns.com/dns-query?name=bytelab.vn&type=A'

curl -s -H 'accept: application/dns-json' \
  'https://cloudflare-dns.com/dns-query?name=www.bytelab.vn&type=CNAME'
```

`"Status":0` kèm mục `Answer` = đã có bản ghi. `"Status":3` = domain chưa tồn tại.
`"Status":0` mà chỉ có `Authority` = domain có nhưng **chưa có bản ghi** — đúng tình trạng hiện tại.

### 4.4. Sau khi domain hoạt động — bắt buộc làm lại

1. `PUBLIC_SITE_URL` phải là `https://bytelab.vn` (đã là mặc định trong code, nhưng kiểm tra
   lại biến trên dashboard).
2. **Retry deployment** (Deployments → ⋯ → Retry) để build lại.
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

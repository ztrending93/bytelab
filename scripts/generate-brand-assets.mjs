/**
 * Sinh toàn bộ asset thương hiệu từ các file nguồn trong brand/.
 *
 * Nguồn (nền trong suốt, đều có watermark 48x48 ở góc phải dưới):
 *   brand/favicon.png     → badge biểu tượng → favicon + icon PWA
 *   brand/logo.png        → logo dọc: mark trên, chữ "ByteLab" dưới
 *   brand/logo-ngang.png  → lockup ngang: mark trái, chữ phải (Header)
 *   brand/logo_slogan.png → lockup ngang + dòng slogan (OG image)
 *
 * Quy trình mỗi file: xoá watermark → trim → dùng nguyên bản (không cắt band),
 * trừ logo.png cần tách mark (band trên) để làm logo-mark.png.
 *
 * Chạy: node scripts/generate-brand-assets.mjs
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = resolve(root, 'brand');
const publicDir = resolve(root, 'public');
const outBrand = resolve(publicDir, 'brand');

const NAVY = '#1A233A';
const CORAL = '#FF6843';
const OFF_WHITE = '#F8FAFC';
const INK = '#475569';

const WATERMARK = 52; // watermark nguồn là 48x48 → cắt dư 4px

await mkdir(outBrand, { recursive: true });

/* ------------------------------ helpers ------------------------------ */

/** Xoá watermark góc phải dưới, trim viền trong suốt. Trả PNG buffer. */
async function cleanSource(file) {
  const base = await sharp(resolve(brandDir, file))
    .ensureAlpha()
    .trim({ threshold: 8 })
    .png()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = base.info;
  const { data } = await sharp(base.data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  for (let y = Math.max(0, height - WATERMARK); y < height; y++) {
    for (let x = Math.max(0, width - WATERMARK); x < width; x++) {
      data[(y * width + x) * channels + 3] = 0;
    }
  }

  const png = await sharp(data, { raw: { width, height, channels } }).png().toBuffer();
  const trimmed = await sharp(png).trim({ threshold: 8 }).png()
    .toBuffer({ resolveWithObject: true });

  return { png: trimmed.data, width: trimmed.info.width, height: trimmed.info.height };
}

/** Đặt ảnh vào canvas vuông trong suốt, giữ tỉ lệ, chừa lề theo tỉ lệ. */
async function squarePadded(png, size, padRatio = 0.08) {
  const inner = Math.max(1, Math.round(size * (1 - padRatio * 2)));
  const scaled = await sharp(png)
    .resize({ width: inner, height: inner, fit: 'inside' })
    .png()
    .toBuffer();

  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: scaled, gravity: 'center' }])
    .png()
    .toBuffer();
}

/** Cắt vùng nội dung đầu tiên (band trên) — dùng tách mark khỏi logo dọc. */
async function topBand(png) {
  const meta = await sharp(png).metadata();
  const { width, height } = meta;
  const { data } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ch = 4;

  // tìm dải hàng đầu tiên có nội dung (khoảng trống >= 6px kết thúc band)
  let y0 = -1;
  let y1 = height - 1;
  let empty = 0;
  for (let y = 0; y < height; y++) {
    let has = false;
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * ch + 3] > 40) {
        has = true;
        break;
      }
    }
    if (has) {
      if (y0 < 0) y0 = y;
      empty = 0;
    } else if (y0 >= 0) {
      if (++empty >= 6) {
        y1 = y - empty;
        break;
      }
    }
  }
  if (y0 < 0) return png;

  // bbox ngang trong band
  let x0 = width;
  let x1 = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * ch + 3] > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
    }
  }

  return sharp(png)
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .png()
    .toBuffer();
}

/** ICO container từ nhiều PNG buffers. */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + images.length * 16;
  for (const img of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 0);
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(img.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += img.data.length;
  }

  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

/* ------------------------------ sources ------------------------------ */

const badgeSrc = await cleanSource('favicon.png');
const logoSrc = await cleanSource('logo.png');
const lockupSrc = await cleanSource('logo-ngang.png');
const sloganSrc = await cleanSource('logo_slogan.png');

console.log('Nguồn đã xử lý:');
for (const [name, src] of [
  ['favicon', badgeSrc],
  ['logo (dọc)', logoSrc],
  ['logo-ngang', lockupSrc],
  ['logo_slogan', sloganSrc],
]) {
  console.log(`  ${name.padEnd(14)} ${src.width}x${src.height}  tỉ lệ ${(src.width / src.height).toFixed(2)}`);
}

/* ------------------------------ icons ------------------------------ */

// App icon: badge có lề rộng hơn để an toàn trên mọi nền
const icon512 = await squarePadded(badgeSrc.png, 512, 0.07);
await writeFile(resolve(outBrand, 'icon-512.png'), icon512);

const icon192 = await squarePadded(badgeSrc.png, 192, 0.07);
await writeFile(resolve(outBrand, 'icon-192.png'), icon192);

// Maskable: Android cắt tới 20% mỗi cạnh → logo phải nằm trong vòng an toàn
const iconMaskable = await squarePadded(badgeSrc.png, 512, 0.18);
await writeFile(resolve(outBrand, 'icon-512-maskable.png'), iconMaskable);

// Apple touch: iOS không hỗ trợ alpha → nền đặc
const touchInner = await squarePadded(badgeSrc.png, 180, 0.09);
const touch = await sharp(touchInner).flatten({ background: OFF_WHITE }).png().toBuffer();
await writeFile(resolve(outBrand, 'apple-touch-icon.png'), touch);

// Favicon raster
const fav16 = await squarePadded(badgeSrc.png, 16, 0.05);
const fav32 = await squarePadded(badgeSrc.png, 32, 0.05);
const fav48 = await squarePadded(badgeSrc.png, 48, 0.05);
const fav128 = await squarePadded(badgeSrc.png, 128, 0.05);

await writeFile(resolve(publicDir, 'favicon-16.png'), fav16);
await writeFile(resolve(publicDir, 'favicon-32.png'), fav32);
await writeFile(resolve(publicDir, 'favicon-48.png'), fav48);
await writeFile(
  resolve(publicDir, 'favicon.ico'),
  buildIco([
    { size: 16, data: fav16 },
    { size: 32, data: fav32 },
    { size: 48, data: fav48 },
  ]),
);

// favicon.svg — nhúng PNG 128px, scale mượt trên tab retina
await writeFile(
  resolve(publicDir, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <image width="128" height="128" href="data:image/png;base64,${fav128.toString('base64')}"/>
</svg>
`,
);

/* ------------------------------ logos ------------------------------ */

// Lockup ngang cho Header/Footer — xuất theo bội số chiều cao để nét ở mọi DPI
const lockupPng = await sharp(lockupSrc.png).png().toBuffer();
for (const [suffix, height] of [
  ['', 48],
  ['@2x', 96],
  ['@3x', 144],
]) {
  const out = await sharp(lockupPng).resize({ height, fit: 'inside' }).png().toBuffer();
  await writeFile(resolve(outBrand, `logo-lockup${suffix}.png`), out);
}

// Logo dọc đầy đủ (mark + chữ) — dùng cho trang cần logo lớn
const vertical = await sharp(logoSrc.png).resize({ height: 360, fit: 'inside' }).png().toBuffer();
await writeFile(resolve(outBrand, 'logo-vertical.png'), vertical);

// Mark riêng (chỉ biểu tượng) — tách từ band trên của logo dọc
const markOnly = await topBand(logoSrc.png);
const mark = await squarePadded(markOnly, 256, 0.06);
await writeFile(resolve(outBrand, 'logo-mark.png'), mark);

/* ------------------------------ OG image ------------------------------ */

// Chỉ lấy band trên (lockup logo) — band dưới là slogan tiếng Việt dài,
// sẽ bị trùng với dòng tagline tiếng Anh của OG.
const sloganMeta = await sharp(sloganSrc.png).metadata();
const sloganLockupOnly = await sharp(sloganSrc.png)
  .extract({ left: 0, top: 0, width: sloganMeta.width, height: 255 })
  .toBuffer();

// Lockup nằm bên trái; bên phải là dải thông tin khái niệm (không phải nội dung giả).
const lockupForOg = await sharp(sloganLockupOnly)
  .resize({ height: 116, fit: 'inside' })
  .png()
  .toBuffer();

const ogBackground = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="1.4" cy="1.4" r="1.4" fill="${CORAL}" opacity="0.22"/>
    </pattern>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="${OFF_WHITE}"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#dots)"/>

  <!-- Thanh nhấn trái -->
  <rect x="0" y="0" width="12" height="630" fill="${NAVY}"/>
  <rect x="0" y="0" width="12" height="190" fill="${CORAL}"/>

  <!-- Tiêu đề định vị, không phải tiêu đề bài viết -->
  <text x="96" y="330" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="58" font-weight="700" fill="${NAVY}">
    Automation &amp; AI
  </text>
  <text x="96" y="396" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="58" font-weight="700" fill="${NAVY}">
    thực chiến, có số liệu.
  </text>

  <!-- Ba gạch đầu dòng ngắn về giá trị -->
  <g font-family="Segoe UI, Inter, Arial, sans-serif" font-size="26" fill="${INK}">
    <text x="96" y="470">n8n · Make · Python · LLM APIs</text>
    <text x="96" y="512">Workflow tải về chạy được</text>
    <text x="96" y="554">Số liệu đo lại được</text>
  </g>

  <line x1="96" y1="590" x2="220" y2="590" stroke="${CORAL}" stroke-width="5" stroke-linecap="round"/>
</svg>`);

await writeFile(
  resolve(outBrand, 'og-default.png'),
  await sharp(ogBackground)
    .composite([{ input: lockupForOg, top: 112, left: 96 }])
    .png({ compressionLevel: 9 })
    .toBuffer(),
);

/* ------------------------------ report ------------------------------ */

const assets = [
  ['icon-512.png', outBrand],
  ['icon-192.png', outBrand],
  ['icon-512-maskable.png', outBrand],
  ['apple-touch-icon.png', outBrand],
  ['logo-lockup.png', outBrand],
  ['logo-lockup@2x.png', outBrand],
  ['logo-lockup@3x.png', outBrand],
  ['logo-vertical.png', outBrand],
  ['logo-mark.png', outBrand],
  ['og-default.png', outBrand],
  ['favicon.ico', publicDir],
  ['favicon.svg', publicDir],
  ['favicon-16.png', publicDir],
  ['favicon-32.png', publicDir],
  ['favicon-48.png', publicDir],
];

console.log('\nAsset đã sinh:');
const { statSync } = await import('node:fs');
for (const [file, dir] of assets) {
  const path = resolve(dir, file);
  const size = Math.round((statSync(path).size / 1024) * 10) / 10;

  let dims = '—';
  if (!file.endsWith('.ico') && !file.endsWith('.svg')) {
    const m = await sharp(path).metadata();
    dims = `${m.width}x${m.height}`;
  }
  console.log(`  ${file.padEnd(24)} ${dims.padEnd(11)} ${size} KB`);
}

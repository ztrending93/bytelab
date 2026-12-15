/**
 * Kiểm tra liên kết nội bộ trong thư mục dist/.
 * Chạy: node scripts/check-links.mjs
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = 'dist';
const files = [];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.name.endsWith('.html')) files.push(path);
  }
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

await walk(root);

let broken = 0;
let checked = 0;

for (const file of files) {
  const html = await readFile(file, 'utf8');
  const hrefs = [...html.matchAll(/href="(\/[^"#?]*)(?:[#?][^"]*)?"/g)].map((m) => m[1]);

  for (const href of new Set(hrefs)) {
    if (href.startsWith('//') || href.startsWith('/_astro')) continue;
    checked++;

    const clean = href.replace(/\/$/, '');
    const candidates = [
      join(root, clean),
      join(root, clean + '.html'),
      join(root, clean, 'index.html'),
    ];

    let ok = false;
    for (const c of candidates) {
      if (await exists(c)) {
        ok = true;
        break;
      }
    }

    if (!ok) {
      console.log(`✗ ${relative(root, file)} → ${href}`);
      broken++;
    }
  }
}

console.log(`\nĐã kiểm tra ${checked} liên kết trong ${files.length} trang.`);
if (broken > 0) {
  console.log(`${broken} liên kết hỏng.`);
  process.exit(1);
}
console.log('Không có liên kết hỏng.');

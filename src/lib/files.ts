import { statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Đọc kích thước file thật trong public/ tại thời điểm build,
 * để nhãn dung lượng trên thẻ tải xuống không bao giờ lệch thực tế.
 */
export function getFileSize(url: string): string | undefined {
  if (!url.startsWith('/downloads/')) return undefined;

  try {
    const path = join(process.cwd(), 'public', url);
    const bytes = statSync(path).size;

    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(2)} MB`;
  } catch {
    return undefined;
  }
}

/** Suy ra loại file từ phần mở rộng. */
export function getFileType(url: string, fallback?: string): string | undefined {
  const match = /\.([a-z0-9]+)$/i.exec(url.split('?')[0]);
  return match ? match[1].toLowerCase() : fallback;
}

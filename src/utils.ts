// Shared utility functions — decimal (1000-based) units matching portal KB limits

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1) return '< 1 B';

  const k = 1000;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

// Some file pickers (including WebKit on Windows) omit WebP and AVIF MIME types.
// Supply a hint for format selection without overriding an explicit type.
export const imageAccept = 'image/*,.png,.jpg,.jpeg,.webp,.avif';

export function withImageType(file: File): File {
  if (file.type && file.type !== 'application/octet-stream') return file;
  const ext = /\.(png|jpe?g|webp|avif)$/i.exec(file.name)?.[1].toLowerCase();
  if (!ext) return file;
  return new File([file], file.name, {
    type: 'image/' + (ext === 'jpg' ? 'jpeg' : ext),
    lastModified: file.lastModified,
  });
}

export interface ImageMeta {
  width: number;
  height: number;
  fileSize: number;
  fileType: string;
  fileName: string;
}

/** Extract basic metadata from an image file (dimensions, size, type). */
export async function getImageMeta(file: File): Promise<ImageMeta> {
  const bitmap = await createImageBitmap(file);
  try {
    return {
      width: bitmap.width,
      height: bitmap.height,
      fileSize: file.size,
      fileType: file.type || 'unknown',
      fileName: file.name,
    };
  } finally {
    bitmap.close();
  }
}

/** Get raw ImageData from any image file via canvas. */
export async function getImageData(file: File): Promise<ImageData> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    bitmap.close();
    throw new Error('Canvas context failed');
  }
  try {
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    bitmap.close();
  }
}

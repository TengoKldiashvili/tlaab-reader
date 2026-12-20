const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const MAX_SOURCE_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024;
export const ARTICLE_IMAGE_MAX_DIMENSION = 1600;
export const ARTICLE_IMAGE_QUALITY = 0.8;

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('სურათის შეკუმშვა ვერ მოხერხდა'));
    }, type, quality);
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ფაილი სწორი სურათი არ არის'));
    };
    image.src = objectUrl;
  });
}

function extensionForMimeType(type: string): string {
  if (type === 'image/webp') return 'webp';
  if (type === 'image/png') return 'png';
  return 'jpg';
}

export async function compressArticleImage(file: File): Promise<File> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('ნებადართულია მხოლოდ JPG, PNG და WEBP სურათები');
  }
  if (file.size === 0 || file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error('სურათის საწყისი ზომა უნდა იყოს 20MB-ზე ნაკლები');
  }

  const image = await loadImage(file);
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('სურათის ზომები არასწორია');
  }

  const scale = Math.min(
    1,
    ARTICLE_IMAGE_MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight)
  );
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('ბრაუზერმა სურათის დამუშავება ვერ შეძლო');

  context.drawImage(image, 0, 0, width, height);

  let compressed = await canvasToBlob(canvas, 'image/webp', ARTICLE_IMAGE_QUALITY);
  for (const quality of [0.72, 0.64]) {
    if (compressed.size <= 1.5 * 1024 * 1024 || compressed.type !== 'image/webp') break;
    compressed = await canvasToBlob(canvas, 'image/webp', quality);
  }

  const wasResized = scale < 1;
  const output = wasResized || compressed.size < file.size ? compressed : file;
  if (output.size > MAX_UPLOAD_IMAGE_BYTES) {
    throw new Error('შეკუმშული სურათი 5MB-ზე ნაკლები უნდა იყოს');
  }

  const extension = extensionForMimeType(output.type);
  return new File([output], `article-image.${extension}`, {
    type: output.type,
    lastModified: Date.now(),
  });
}

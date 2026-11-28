/**
 * Client-side canvas image compression to keep screenshots, profile photos,
 * and slider images fast, crisp, and safely within localStorage & Firestore limits.
 */
export async function compressImageDataUrl(
  dataUrl: string,
  options: { maxDim?: number; quality?: number; maxChars?: number } = {}
): Promise<string> {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }

  const maxDim = options.maxDim ?? 1080;
  const initialQuality = options.quality ?? 0.8;
  const maxChars = options.maxChars ?? 320000;

  if (dataUrl.length <= maxChars) {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = initialQuality;
        let out = canvas.toDataURL('image/jpeg', quality);

        while (out.length > maxChars && quality > 0.35) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }

        // If still larger than maxChars, shrink dimensions once more
        if (out.length > maxChars) {
          const shrink = Math.sqrt(maxChars / out.length) * 0.9;
          const w2 = Math.max(240, Math.round(width * shrink));
          const h2 = Math.max(240, Math.round(height * shrink));
          canvas.width = w2;
          canvas.height = h2;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w2, h2);
          ctx.drawImage(img, 0, 0, w2, h2);
          out = canvas.toDataURL('image/jpeg', 0.65);
        }

        resolve(out);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function readFileAsCompressedDataUrl(
  file: File,
  options: { maxDim?: number; quality?: number; maxChars?: number } = {}
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = reader.result as string;
      const compressed = await compressImageDataUrl(raw, options);
      resolve(compressed);
    };
    reader.onerror = () => reject(new Error('फ़ाइल पढ़ने में त्रुटि आई।'));
    reader.readAsDataURL(file);
  });
}

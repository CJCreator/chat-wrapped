const MAX_BYTES = 15 * 1024 * 1024;
const SIZE = 540;

/**
 * Reads a picked image on this device and returns a centre-cropped 540x540 JPEG as a data: URL.
 * A data: URL (never blob:) keeps PNG export working under the page's CSP. Nothing is uploaded.
 * Throws Error('photo-too-big') or Error('photo-unreadable').
 */
export async function coverPhotoFromFile(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error('photo-too-big');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error('photo-unreadable');
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('photo-unreadable');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    throw new Error('photo-unreadable');
  } finally {
    URL.revokeObjectURL(url);
  }
}

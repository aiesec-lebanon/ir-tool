import { MOST_PICTURE } from '../../shared/domain.ts';

const SIDES = [2000, 1400, 1000];

/** Any picture as a JPEG that is small enough. Drawn again, it no longer says where it was taken. */
export async function asJpeg(file: File): Promise<File | null> {
  const image = await createImageBitmap(file).catch(() => null);
  const canvas = document.createElement('canvas');
  const paper = canvas.getContext('2d');
  if (!image || !paper) return null;
  for (const side of SIDES) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    paper.fillStyle = 'white';
    paper.fillRect(0, 0, canvas.width, canvas.height);
    paper.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    if (jpeg && jpeg.size <= MOST_PICTURE) return new File([jpeg], file.name, { type: 'image/jpeg' });
  }
  return null;
}

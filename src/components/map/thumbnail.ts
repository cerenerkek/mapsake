import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { photoFileUri } from '@/services/photos';

// Android haritasındaki pinler için küçük JPEG kopyalar.
// iPhone fotoğrafları çoğunlukla HEIC biçimindedir; Android onları gösterebilir ama harita sayfası (WebView) açamaz.
// Küçük kopya ayrıca haritayı hafifletir: 50 piksellik pin için 12 megapiksellik fotoğraf yüklenmez.

const SIZE = 160;
const pending = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve(); // büyük fotoğraflar belleği doldurmasın: birer birer

/** Kapak fotoğrafının küçük kopyasının adresi. Kopya önbellekte durur; telefon silerse yeniden hazırlanır. */
export function thumbnailUri(coverPath: string): Promise<string> {
  let task = pending.get(coverPath);
  if (!task) {
    task = queue.then(() => create(coverPath));
    pending.set(coverPath, task);
    queue = task.catch(() => pending.delete(coverPath)); // hata olursa sonraki sefer yeniden dene
  }
  return task;
}

async function create(coverPath: string) {
  const target = new File(Paths.cache, `pin-${coverPath.split('/').pop()}`);
  if (target.exists) return target.uri;
  const image = await ImageManipulator.manipulate(photoFileUri(coverPath), { maxWidth: SIZE * 2 })
    .resize({ width: SIZE })
    .renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  await new File(saved.uri).move(target);
  return target.uri;
}

import type { UploadedImage } from '@distribuidora/shared';
import { UploadedImageModel, getNextId } from '../models';

function toImage(doc: { entityId: number; data: Record<string, unknown> }): UploadedImage {
  return { ...(doc.data as unknown as UploadedImage), id: doc.entityId };
}

export class ImageRepository {
  async all(): Promise<UploadedImage[]> {
    const docs = await UploadedImageModel.find().sort({ createdAt: -1 });
    return docs.map(toImage);
  }

  async save(image: UploadedImage): Promise<UploadedImage> {
    const id = await getNextId('image');
    const data = { ...image, id } as unknown as Record<string, unknown>;
    await UploadedImageModel.create({ entityId: id, data });
    return data as unknown as UploadedImage;
  }

  async delete(id: number): Promise<string | null> {
    const doc = await UploadedImageModel.findOne({ entityId: id });
    if (!doc) return null;
    const filename = String((doc.data as unknown as UploadedImage).filename ?? '');
    await UploadedImageModel.deleteOne({ entityId: id });
    return filename;
  }
}

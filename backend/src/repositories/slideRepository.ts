import type { Slide } from '@distribuidora/shared';
import { SlideModel, getNextId } from '../models';

function toSlide(doc: { entityId: number; data: Record<string, unknown> }): Slide {
  return { ...(doc.data as Slide), id: doc.entityId };
}

export class SlideRepository {
  async all(): Promise<Slide[]> {
    const docs = await SlideModel.find().sort({ 'data.sort_order': 1 });
    return docs.map(toSlide);
  }

  async upsert(slide: Slide): Promise<Slide> {
    let id = Number(slide.id ?? 0);
    if (!id) {
      id = await getNextId('slide');
    }

    const data = { ...slide, id } as unknown as Record<string, unknown>;
    await SlideModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as Slide;
  }

  async replaceAll(slides: Slide[]): Promise<void> {
    for (const slide of slides) {
      await this.upsert(slide);
    }
  }

  async delete(id: number): Promise<void> {
    await SlideModel.deleteOne({ entityId: id });
  }
}

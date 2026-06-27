import type { Invoice } from '@distribuidora/shared';
import { InvoiceModel, InvoiceTombstoneModel } from '../models';
import { generateId } from '../seeders';

function toInvoice(doc: { entityId: string; data: Record<string, unknown> }): Invoice {
  return { ...(doc.data as unknown as Invoice), id: doc.entityId };
}

export class InvoiceRepository {
  async all(): Promise<Invoice[]> {
    const docs = await InvoiceModel.find().sort({ createdAt: -1 });
    return docs.map(toInvoice);
  }

  async find(id: string): Promise<Invoice | null> {
    const doc = await InvoiceModel.findOne({ entityId: id });
    return doc ? toInvoice(doc) : null;
  }

  private async isTombstoned(id: string): Promise<boolean> {
    const count = await InvoiceTombstoneModel.countDocuments({ entityId: id });
    return count > 0;
  }

  async upsert(invoice: Invoice): Promise<Invoice> {
    let id = String(invoice.id ?? '');
    if (!id) {
      id = generateId();
      invoice = { ...invoice, id };
    }

    if (await this.isTombstoned(id)) {
      return invoice;
    }

    const data = invoice as unknown as Record<string, unknown>;
    await InvoiceModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as Invoice;
  }

  async replaceAll(invoices: Invoice[]): Promise<void> {
    for (const invoice of invoices) {
      await this.upsert(invoice);
    }
  }

  async delete(id: string): Promise<void> {
    await InvoiceTombstoneModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id },
      { upsert: true }
    );
    await InvoiceModel.deleteOne({ entityId: id });
  }

  async saveAfipData(id: string, afipData: Record<string, unknown>): Promise<Invoice | null> {
    const doc = await InvoiceModel.findOne({ entityId: id });
    if (!doc) return null;

    const data = { ...doc.data, ...afipData };
    doc.data = data;
    await doc.save();
    return toInvoice(doc);
  }
}

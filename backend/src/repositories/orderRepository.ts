import type { Order } from '@distribuidora/shared';
import { OrderModel, OrderTombstoneModel } from '../models';
import { generateId } from '../seeders';
import { ClientRepository } from './clientRepository';

function toOrder(doc: { entityId: string; data: Record<string, unknown> }): Order {
  return { ...(doc.data as unknown as Order), id: doc.entityId };
}

export class OrderRepository {
  private clientRepo = new ClientRepository();

  async all(): Promise<Order[]> {
    const docs = await OrderModel.find().sort({ createdAt: -1 });
    return docs.map(toOrder);
  }

  async find(id: string): Promise<Order | null> {
    const doc = await OrderModel.findOne({ entityId: id });
    return doc ? toOrder(doc) : null;
  }

  private async isTombstoned(id: string): Promise<boolean> {
    const count = await OrderTombstoneModel.countDocuments({ entityId: id });
    return count > 0;
  }

  async upsert(order: Order): Promise<Order> {
    let id = String(order.id ?? '');
    if (!id) {
      id = generateId();
      order = { ...order, id };
    }

    if (await this.isTombstoned(id)) {
      return order;
    }

    let clientId = order.clientId ?? null;
    if (clientId && !(await this.clientRepo.exists(String(clientId)))) {
      clientId = null;
    }

    const data = { ...order, clientId } as unknown as Record<string, unknown>;
    await OrderModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as Order;
  }

  async replaceAll(orders: Order[]): Promise<void> {
    for (const order of orders) {
      await this.upsert(order);
    }
  }

  async delete(id: string): Promise<void> {
    await OrderTombstoneModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id },
      { upsert: true }
    );
    await OrderModel.deleteOne({ entityId: id });
  }
}

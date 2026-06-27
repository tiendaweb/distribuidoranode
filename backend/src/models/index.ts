import mongoose, { Schema, Document } from 'mongoose';

export interface IUserDoc extends Document {
  email: string;
  passwordHash: string;
  name: string;
}

const userSchema = new Schema<IUserDoc>(
  {
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUserDoc>('User', userSchema);

export interface IProductDoc extends Document {
  entityId: string;
  data: Record<string, unknown>;
}

const productSchema = new Schema<IProductDoc>(
  {
    entityId: { type: String, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const ProductModel = mongoose.model<IProductDoc>('Product', productSchema);

export interface IClientDoc extends Document {
  entityId: string;
  data: Record<string, unknown>;
}

const clientSchema = new Schema<IClientDoc>(
  {
    entityId: { type: String, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const ClientModel = mongoose.model<IClientDoc>('Client', clientSchema);

export interface IOrderDoc extends Document {
  entityId: string;
  data: Record<string, unknown>;
}

const orderSchema = new Schema<IOrderDoc>(
  {
    entityId: { type: String, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const OrderModel = mongoose.model<IOrderDoc>('Order', orderSchema);

export interface IInvoiceDoc extends Document {
  entityId: string;
  data: Record<string, unknown>;
}

const invoiceSchema = new Schema<IInvoiceDoc>(
  {
    entityId: { type: String, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const InvoiceModel = mongoose.model<IInvoiceDoc>('Invoice', invoiceSchema);

export interface ISlideDoc extends Document {
  entityId: number;
  data: Record<string, unknown>;
}

const slideSchema = new Schema<ISlideDoc>(
  {
    entityId: { type: Number, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const SlideModel = mongoose.model<ISlideDoc>('Slide', slideSchema);

export interface IUploadedImageDoc extends Document {
  entityId: number;
  data: Record<string, unknown>;
}

const uploadedImageSchema = new Schema<IUploadedImageDoc>(
  {
    entityId: { type: Number, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const UploadedImageModel = mongoose.model<IUploadedImageDoc>('UploadedImage', uploadedImageSchema);

export interface IPriceListDoc extends Document {
  entityId: number;
  data: Record<string, unknown>;
}

const priceListSchema = new Schema<IPriceListDoc>(
  {
    entityId: { type: Number, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const PriceListModel = mongoose.model<IPriceListDoc>('PriceList', priceListSchema);

export interface IChangeLogDoc extends Document {
  entityId: string;
  data: Record<string, unknown>;
}

const changeLogSchema = new Schema<IChangeLogDoc>(
  {
    entityId: { type: String, required: true, unique: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const ChangeLogModel = mongoose.model<IChangeLogDoc>('ChangeLog', changeLogSchema);

export interface IAfipConfigDoc extends Document {
  singleton: boolean;
  data: Record<string, unknown>;
}

const afipConfigSchema = new Schema<IAfipConfigDoc>(
  {
    singleton: { type: Boolean, default: true, unique: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const AfipConfigModel = mongoose.model<IAfipConfigDoc>('AfipConfig', afipConfigSchema);

export interface IAfipTicketDoc extends Document {
  key: string;         // `${cuit}:${environment}`
  token: string;
  sign: string;
  generationTime: Date;
  expirationTime: Date;
}

const afipTicketSchema = new Schema<IAfipTicketDoc>(
  {
    key:            { type: String, required: true, unique: true },
    token:          { type: String, required: true },
    sign:           { type: String, required: true },
    generationTime: { type: Date, required: true },
    expirationTime: { type: Date, required: true },
  },
  { timestamps: true }
);
afipTicketSchema.index({ expirationTime: 1 }, { expireAfterSeconds: 0 });

export const AfipTicketModel = mongoose.model<IAfipTicketDoc>('AfipTicket', afipTicketSchema);

export interface ITombstoneDoc extends Document {
  entityId: string;
}

const orderTombstoneSchema = new Schema<ITombstoneDoc>(
  { entityId: { type: String, required: true, unique: true } },
  { timestamps: true }
);

export const OrderTombstoneModel = mongoose.model<ITombstoneDoc>('OrderTombstone', orderTombstoneSchema);

const invoiceTombstoneSchema = new Schema<ITombstoneDoc>(
  { entityId: { type: String, required: true, unique: true } },
  { timestamps: true }
);

export const InvoiceTombstoneModel = mongoose.model<ITombstoneDoc>('InvoiceTombstone', invoiceTombstoneSchema);

export interface IAppMetaDoc extends Document {
  installed: boolean;
  installedAt?: Date;
}

const appMetaSchema = new Schema<IAppMetaDoc>({
  installed: { type: Boolean, default: false },
  installedAt: { type: Date },
});

export const AppMetaModel = mongoose.model<IAppMetaDoc>('AppMeta', appMetaSchema);

export interface ICounterDoc extends Document {
  name: string;
  value: number;
}

const counterSchema = new Schema<ICounterDoc>({
  name: { type: String, required: true, unique: true },
  value: { type: Number, default: 0 },
});

export const CounterModel = mongoose.model<ICounterDoc>('Counter', counterSchema);

export async function getNextId(name: string): Promise<number> {
  const counter = await CounterModel.findOneAndUpdate(
    { name },
    { $inc: { value: 1 } },
    { upsert: true, new: true }
  );
  return counter?.value ?? 1;
}

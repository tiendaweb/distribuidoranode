import type {
  Product, Client, Order, Invoice, Slide, UploadedImage, PriceList, ChangeLogEntry, BootstrapData,
} from '@distribuidora/shared';
import { create } from 'zustand';
import { apiFetch } from '@/lib/api';

interface AppState {
  loaded: boolean;
  isAdminMode: boolean;
  user: { id: string; email: string; name: string } | null;
  cart: { product: Product; qty: number }[];
  adminCart: { product: Product; qty: number }[];
  currentFilter: string;
  currentSearch: string;
  adminSelectedClient: string | null;
  adminDocumentType: string;
  adminPosCategory: string;
  products: Product[];
  clients: Client[];
  adminOrders: Order[];
  adminInvoices: Invoice[];
  slides: Slide[];
  uploadedImages: UploadedImage[];
  priceLists: PriceList[];
  activePriceListId: number | string | null;
  changeLog: ChangeLogEntry[];
  toast: string | null;

  setToast: (msg: string | null) => void;
  setAdminMode: (v: boolean) => void;
  setUser: (u: AppState['user']) => void;
  loadBootstrap: () => Promise<void>;
  persistData: (opts?: { skipCatalog?: boolean }) => Promise<void>;
  getProductPrice: (product: Product, clientId?: string | null) => number;
  addToCart: (product: Product, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  addToAdminCart: (product: Product, qty?: number) => void;
  clearAdminCart: () => void;
  saveProduct: (p: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  saveClient: (c: Client) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  saveOrder: (o: Order) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  saveInvoice: (i: Invoice) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  addChangeLog: (entry: ChangeLogEntry) => void;
  setProducts: (p: Product[]) => void;
  setClients: (c: Client[]) => void;
}

function normalizeProduct(p: Product): Product {
  return { ...p, sku: p.sku ?? (p.id ? `SKU-${p.id}` : '') };
}

function normalizeClient(c: Client): Client {
  return { ...c, client_code: c.client_code ?? c.codigo ?? '' };
}

export const useAppStore = create<AppState>((set, get) => ({
  loaded: false,
  isAdminMode: false,
  user: null,
  cart: [],
  adminCart: [],
  currentFilter: 'all',
  currentSearch: '',
  adminSelectedClient: null,
  adminDocumentType: 'negro',
  adminPosCategory: 'all',
  products: [],
  clients: [],
  adminOrders: [],
  adminInvoices: [],
  slides: [],
  uploadedImages: [],
  priceLists: [{ id: 1, name: 'Principal', description: 'Lista estándar', factor: 1, is_active: 1, is_default: 1, overrides: {} }],
  activePriceListId: 1,
  changeLog: [],
  toast: null,

  setToast: (msg) => set({ toast: msg }),
  setAdminMode: (v) => set({ isAdminMode: v }),
  setUser: (u) => set({ user: u }),

  loadBootstrap: async () => {
    try {
      const defaults = await apiFetch<{ products: Product[]; clients: Client[]; slides: Slide[] }>('/defaults');
      const state = await apiFetch<BootstrapData>('/bootstrap');

      set({
        products: (state.products?.length ? state.products : defaults.products).map(normalizeProduct),
        clients: (state.clients?.length ? state.clients : defaults.clients).map(normalizeClient),
        adminOrders: state.orders ?? [],
        adminInvoices: state.invoices ?? [],
        slides: state.slides?.length ? state.slides : defaults.slides,
        uploadedImages: state.images ?? [],
        priceLists: state.price_lists?.length
          ? state.price_lists.map((pl) => ({ ...pl, overrides: Array.isArray(pl.overrides) ? {} : (pl.overrides ?? {}) }))
          : [{ id: 1, name: 'Principal', description: 'Lista estándar', factor: 1, is_active: 1, is_default: 1, overrides: {} }],
        changeLog: state.change_log ?? [],
        activePriceListId: state.price_lists?.find((pl) => pl.is_default)?.id ?? 1,
        loaded: true,
      });
    } catch (e) {
      console.error('Bootstrap failed', e);
      set({ loaded: true });
    }
  },

  persistData: async (opts = {}) => {
    const s = get();
    const skipCatalog = opts.skipCatalog === true;
    const isAdmin = s.isAdminMode;

    if (isAdmin && !skipCatalog && !s.products.length && !s.clients.length) return;

    const payload = isAdmin && !skipCatalog
      ? {
          products: s.products,
          clients: s.clients,
          orders: s.adminOrders,
          invoices: s.adminInvoices,
          slides: s.slides,
          price_lists: s.priceLists,
          change_log: s.changeLog,
        }
      : { orders: s.adminOrders, invoices: s.adminInvoices };

    try {
      await apiFetch('/state', { method: 'PUT', body: JSON.stringify(payload) });
    } catch (e) {
      console.warn('persistData error', e);
    }
  },

  getProductPrice: (product, clientId) => {
    const s = get();
    let listId = s.activePriceListId;
    if (clientId) {
      const client = s.clients.find((c) => c.id === clientId);
      if (client?.price_list_id) listId = client.price_list_id;
    }
    const list = s.priceLists.find((pl) => pl.id === listId) ?? s.priceLists[0];
    const base = product.sale > 0 ? product.sale : product.price;
    if (!list) return base;
    const override = list.overrides?.[product.id];
    if (override !== undefined) return override;
    return Math.round(base * (list.factor ?? 1) * 100) / 100;
  },

  addToCart: (product, qty = 1) => {
    set((s) => {
      const existing = s.cart.find((c) => c.product.id === product.id);
      if (existing) {
        return { cart: s.cart.map((c) => c.product.id === product.id ? { ...c, qty: c.qty + qty } : c) };
      }
      return { cart: [...s.cart, { product, qty }] };
    });
    get().persistData();
  },

  removeFromCart: (productId) => {
    set((s) => ({ cart: s.cart.filter((c) => c.product.id !== productId) }));
    get().persistData();
  },

  updateCartQty: (productId, qty) => {
    if (qty <= 0) { get().removeFromCart(productId); return; }
    set((s) => ({ cart: s.cart.map((c) => c.product.id === productId ? { ...c, qty } : c) }));
    get().persistData();
  },

  clearCart: () => set({ cart: [] }),

  addToAdminCart: (product, qty = 1) => {
    set((s) => {
      const existing = s.adminCart.find((c) => c.product.id === product.id);
      if (existing) {
        return { adminCart: s.adminCart.map((c) => c.product.id === product.id ? { ...c, qty: c.qty + qty } : c) };
      }
      return { adminCart: [...s.adminCart, { product, qty }] };
    });
  },

  clearAdminCart: () => set({ adminCart: [] }),

  saveProduct: async (p) => {
    const saved = await apiFetch<Product>(`/products/${encodeURIComponent(p.id)}`, { method: 'PUT', body: JSON.stringify(p) });
    set((s) => ({
      products: s.products.some((x) => x.id === saved.id)
        ? s.products.map((x) => x.id === saved.id ? saved : x)
        : [...s.products, saved],
    }));
    await get().persistData();
  },

  deleteProduct: async (id) => {
    await apiFetch(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
    set((s) => ({ products: s.products.filter((p) => p.id !== id) }));
  },

  saveClient: async (c) => {
    const saved = await apiFetch<Client>(`/clients/${encodeURIComponent(c.id)}`, { method: 'PUT', body: JSON.stringify(c) });
    set((s) => ({
      clients: s.clients.some((x) => x.id === saved.id)
        ? s.clients.map((x) => x.id === saved.id ? saved : x)
        : [...s.clients, saved],
    }));
    await get().persistData();
  },

  deleteClient: async (id) => {
    await apiFetch(`/clients/${encodeURIComponent(id)}`, { method: 'DELETE' });
    set((s) => ({ clients: s.clients.filter((c) => c.id !== id) }));
  },

  saveOrder: async (o) => {
    const saved = await apiFetch<Order>(`/orders/${encodeURIComponent(o.id)}`, { method: 'PUT', body: JSON.stringify(o) });
    set((s) => ({
      adminOrders: s.adminOrders.some((x) => x.id === saved.id)
        ? s.adminOrders.map((x) => x.id === saved.id ? saved : x)
        : [saved, ...s.adminOrders],
    }));
    await get().persistData();
  },

  saveInvoice: async (i) => {
    const saved = await apiFetch<Invoice>(`/invoices/${encodeURIComponent(i.id)}`, { method: 'PUT', body: JSON.stringify(i) });
    set((s) => ({
      adminInvoices: s.adminInvoices.some((x) => x.id === saved.id)
        ? s.adminInvoices.map((x) => x.id === saved.id ? saved : x)
        : [saved, ...s.adminInvoices],
    }));
    await get().persistData();
  },

  deleteOrder: async (id) => {
    await apiFetch(`/orders/${encodeURIComponent(id)}`, { method: 'DELETE' });
    set((s) => ({ adminOrders: s.adminOrders.filter((x) => x.id !== id) }));
    await get().persistData();
  },

  deleteInvoice: async (id) => {
    await apiFetch(`/invoices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    set((s) => ({ adminInvoices: s.adminInvoices.filter((x) => x.id !== id) }));
    await get().persistData();
  },

  addChangeLog: (entry) => set((s) => ({ changeLog: [entry, ...s.changeLog] })),
  setProducts: (p) => set({ products: p }),
  setClients: (c) => set({ clients: c }),
}));

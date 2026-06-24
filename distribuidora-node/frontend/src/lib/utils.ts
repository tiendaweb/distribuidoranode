import { APP_CONFIG } from './config';

export function generateOrderNumber(): string {
  const ts = Date.now();
  const rand = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `ord-${ts}-${rand}`;
}

export function generateId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatDate(date?: string | Date): string {
  const d = date ? new Date(date) : new Date();
  return d.toLocaleDateString(APP_CONFIG.LOCALE);
}

export function formatDateTime(date?: string | Date): string {
  const d = date ? new Date(date) : new Date();
  return d.toLocaleString(APP_CONFIG.LOCALE);
}

const GEO_CACHE_KEY = 'dist_geocode_cache';

export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  if (!address?.trim()) return null;
  try {
    const cache = JSON.parse(localStorage.getItem(GEO_CACHE_KEY) || '{}') as Record<string, { lat: number; lng: number }>;
    if (cache[address]) return cache[address];

    const q = encodeURIComponent(`${address}, ${APP_CONFIG.MAP.LOCATION_NAME}`);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`, {
      headers: { 'Accept-Language': 'es' },
    });
    const data = await res.json();
    if (!data?.[0]) return null;
    const result = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    cache[address] = result;
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache));
    return result;
  } catch {
    return null;
  }
}

export function normalizeSlideUrl(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  return raw.replace('/storage/images/', '/storage/store/images/');
}

export function cartTotal(items: { product: { price: number; sale: number }; qty: number }[], getPrice?: (p: { price: number; sale: number }) => number): number {
  return items.reduce((sum, item) => {
    const price = getPrice ? getPrice(item.product) : (item.product.sale > 0 ? item.product.sale : item.product.price);
    return sum + price * item.qty;
  }, 0);
}

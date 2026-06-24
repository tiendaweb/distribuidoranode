'use client';

import Link from 'next/link';
import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { APP_CONFIG, formatPrice } from '@/lib/config';
import { generateOrderNumber, generateId, cartTotal } from '@/lib/utils';
import type { Order } from '@distribuidora/shared';

export default function CatalogPage() {
  const products = useAppStore((s) => s.products);
  const slides = useAppStore((s) => s.slides);
  const cart = useAppStore((s) => s.cart);
  const currentFilter = useAppStore((s) => s.currentFilter);
  const currentSearch = useAppStore((s) => s.currentSearch);
  const addToCart = useAppStore((s) => s.addToCart);
  const removeFromCart = useAppStore((s) => s.removeFromCart);
  const updateCartQty = useAppStore((s) => s.updateCartQty);
  const clearCart = useAppStore((s) => s.clearCart);
  const saveOrder = useAppStore((s) => s.saveOrder);
  const setToast = useAppStore((s) => s.setToast);
  const getProductPrice = useAppStore((s) => s.getProductPrice);
  const loaded = useAppStore((s) => s.loaded);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sliderIdx, setSliderIdx] = useState(0);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [checkoutName, setCheckoutName] = useState('');
  const [checkoutAddress, setCheckoutAddress] = useState('');

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchCat = filter === 'all' || p.cat === filter;
      const q = search.toLowerCase();
      const matchSearch = !q || p.name.toLowerCase().includes(q) || (p.short ?? '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, filter, search]);

  const total = cartTotal(cart, (p) => getProductPrice(p as never));

  const activeSlides = slides.filter((s) => s.is_active !== 0 && s.is_active !== false);

  const handleCheckout = async () => {
    if (!cart.length) return;
    if (!checkoutName.trim()) { setToast('Ingrese su nombre'); return; }

    const order: Order = {
      id: generateId(),
      orderNumber: generateOrderNumber(),
      date: new Date().toISOString(),
      client: checkoutName,
      address: checkoutAddress,
      status: 'pending',
      source: 'web',
      total,
      items: cart.map((c) => ({
        id: c.product.id,
        name: c.product.name,
        qty: c.qty,
        price: c.product.price,
        sale: getProductPrice(c.product),
      })),
    };

    await saveOrder(order);
    clearCart();
    setDrawerOpen(false);
    setToast('Pedido enviado correctamente');
  };

  if (!loaded) {
    return <div className="flex items-center justify-center min-h-screen">Cargando catálogo...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <Link href="/" className="font-bold text-xl text-blue-700">{APP_CONFIG.APP_NAME}</Link>
          <nav className="hidden md:flex gap-4 text-sm">
            <Link href="/" className="text-blue-600 font-medium">Catálogo</Link>
            <Link href="/categorias" className="text-gray-600 hover:text-blue-600">Categorías</Link>
            <Link href="/login" className="text-gray-600 hover:text-blue-600">Admin</Link>
          </nav>
          <button type="button" onClick={() => setDrawerOpen(true)} className="relative btn-primary text-sm">
            <i className="fa-solid fa-cart-shopping mr-2" />
            Carrito ({cart.length})
          </button>
        </div>
      </header>

      {activeSlides.length > 0 && (
        <div className="relative max-w-7xl mx-auto mt-4 px-4">
          <div className="relative h-48 md:h-64 rounded-xl overflow-hidden bg-gray-200">
            <img
              src={activeSlides[sliderIdx]?.image_url ?? activeSlides[sliderIdx]?.imageUrl ?? ''}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          {activeSlides.length > 1 && (
            <div className="flex justify-center gap-2 mt-2">
              {activeSlides.map((_, i) => (
                <button key={i} type="button" onClick={() => setSliderIdx(i)} className={`w-2 h-2 rounded-full ${i === sliderIdx ? 'bg-blue-600' : 'bg-gray-300'}`} />
              ))}
            </div>
          )}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <input
            type="search"
            placeholder="Buscar productos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field flex-1"
          />
          <div className="flex gap-2 flex-wrap">
            {APP_CONFIG.CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilter(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${filter === cat.id ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:border-blue-400'}`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((product) => (
            <article key={product.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
              <div className="aspect-square bg-gray-100 relative">
                {product.img && <img src={product.img} alt={product.name} className="w-full h-full object-cover" />}
                {product.badge && <span className="absolute top-2 left-2 bg-red-500 text-white text-xs px-2 py-1 rounded">{product.badge}</span>}
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-gray-900 line-clamp-2">{product.name}</h3>
                <p className="text-sm text-gray-500 mt-1 line-clamp-2">{product.short}</p>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <span className="text-lg font-bold text-blue-700">{formatPrice(getProductPrice(product))}</span>
                    {product.sale > 0 && product.sale < product.price && (
                      <span className="text-sm text-gray-400 line-through ml-2">{formatPrice(product.price)}</span>
                    )}
                  </div>
                  <button type="button" onClick={() => addToCart(product)} className="btn-primary text-sm py-1.5 px-3">
                    <i className="fa-solid fa-plus" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 && (
          <p className="text-center text-gray-500 py-12">No se encontraron productos</p>
        )}
      </main>

      {drawerOpen && (
        <div className="fixed inset-0 z-[200] flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <div className="ml-auto w-full max-w-md bg-white h-full shadow-xl flex flex-col relative">
            <div className="p-4 border-b flex justify-between items-center">
              <h2 className="font-bold text-lg">Carrito</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} className="text-gray-500"><i className="fa-solid fa-xmark text-xl" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.map((item) => (
                <div key={item.product.id} className="flex gap-3 border-b pb-3">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{item.product.name}</p>
                    <p className="text-blue-600 text-sm">{formatPrice(getProductPrice(item.product))}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => updateCartQty(item.product.id, item.qty - 1)} className="w-7 h-7 rounded bg-gray-100">-</button>
                    <span>{item.qty}</span>
                    <button type="button" onClick={() => updateCartQty(item.product.id, item.qty + 1)} className="w-7 h-7 rounded bg-gray-100">+</button>
                  </div>
                  <button type="button" onClick={() => removeFromCart(item.product.id)} className="text-red-500"><i className="fa-solid fa-trash" /></button>
                </div>
              ))}
              {cart.length === 0 && <p className="text-gray-500 text-center py-8">Carrito vacío</p>}
            </div>
            {cart.length > 0 && (
              <div className="p-4 border-t space-y-3">
                <input placeholder="Nombre" value={checkoutName} onChange={(e) => setCheckoutName(e.target.value)} className="input-field" />
                <input placeholder="Dirección" value={checkoutAddress} onChange={(e) => setCheckoutAddress(e.target.value)} className="input-field" />
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
                <button type="button" onClick={handleCheckout} className="btn-primary w-full">Confirmar pedido</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

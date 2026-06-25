'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { APP_CONFIG, formatPrice } from '@/lib/config';
import { useAppStore } from '@/store/appStore';

export default function CategoriesPage() {
  const products = useAppStore((s) => s.products);
  const addToCart = useAppStore((s) => s.addToCart);
  const getProductPrice = useAppStore((s) => s.getProductPrice);
  const loaded = useAppStore((s) => s.loaded);
  const [activeCategory, setActiveCategory] = useState<string>(APP_CONFIG.CATEGORIES[0]?.id ?? 'all');

  const categories = useMemo(() => APP_CONFIG.CATEGORIES.map((category) => ({
    ...category,
    products: category.id === 'all' ? products : products.filter((product) => product.cat === category.id),
  })).filter((category) => category.id === 'all' || category.products.length > 0), [products]);

  const active = categories.find((category) => category.id === activeCategory) ?? categories[0];

  if (!loaded) return <div className="min-h-screen flex items-center justify-center">Cargando categorías...</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="font-bold text-xl text-blue-700">La Distribuidora</Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/" className="text-gray-600 hover:text-blue-600">Catálogo</Link>
            <Link href="/login" className="text-gray-600 hover:text-blue-600">Admin</Link>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Categorías</h1>
          <p className="text-gray-600 mt-2">Explorá el catálogo por rubro y agregá productos al carrito.</p>
        </div>

        <div className="grid lg:grid-cols-[260px_1fr] gap-6">
          <aside className="admin-card h-fit">
            <div className="space-y-2">
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setActiveCategory(category.id)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left ${active?.id === category.id ? 'bg-blue-600 text-white' : 'hover:bg-gray-100 text-gray-700'}`}
                >
                  <span>{category.name}</span>
                  <span className="text-xs opacity-80">{category.products.length}</span>
                </button>
              ))}
            </div>
          </aside>

          <section>
            <h2 className="text-2xl font-semibold mb-4">{active?.name}</h2>
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {active?.products.map((product) => (
                <article key={product.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="h-44 bg-gray-100">{product.img && <img src={product.img} alt={product.name} className="w-full h-full object-cover" />}</div>
                  <div className="p-4 space-y-3">
                    <div>
                      <h3 className="font-semibold text-gray-900">{product.name}</h3>
                      <p className="text-sm text-gray-500 line-clamp-2">{product.short}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-blue-700">{formatPrice(getProductPrice(product))}</span>
                      <button type="button" onClick={() => addToCart(product)} className="btn-primary text-sm px-3 py-1.5">Agregar</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

'use client';

import { ReactNode } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice } from '@/lib/config';

type Stat = { label: string; value: string | number };

export function AdminModulePage({ title, description, icon, stats, children }: {
  title: string;
  description: string;
  icon: string;
  stats?: Stat[];
  children?: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center"><i className={`fa-solid ${icon} text-xl`} /></div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{title}</h1>
          <p className="text-gray-600 mt-1">{description}</p>
        </div>
      </header>
      {stats && <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{stats.map((stat) => <div key={stat.label} className="admin-card"><p className="text-sm text-gray-500">{stat.label}</p><p className="text-2xl font-bold mt-1">{stat.value}</p></div>)}</div>}
      {children ?? <div className="admin-card"><p className="text-gray-600">Pantalla base creada para completar la paridad funcional del módulo.</p></div>}
    </div>
  );
}

export function AdminHome() {
  const products = useAppStore((s) => s.products);
  const clients = useAppStore((s) => s.clients);
  const orders = useAppStore((s) => s.adminOrders);
  const total = orders.reduce((sum, order) => sum + (order.total || 0), 0);
  return <AdminModulePage title="Facturación / POS" description="Venta de mostrador, selección de cliente, carrito administrativo, comprobantes y AFIP." icon="fa-receipt" stats={[{ label: 'Productos', value: products.length }, { label: 'Clientes', value: clients.length }, { label: 'Pedidos', value: orders.length }, { label: 'Total pedidos', value: formatPrice(total) }]} />;
}

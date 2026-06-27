'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';

const navItems = [
  { key: 'facturacion', label: 'Facturación', href: '/admin/facturacion', match: ['facturacion'], icon: 'fa-receipt' },
  { key: 'pedidos', label: 'Pedidos', href: '/admin/pedidos', match: ['pedidos'], icon: 'fa-box-open' },
  { key: 'venta-diaria', label: 'Venta Diaria', href: '/admin/venta-diaria', match: ['venta-diaria'], icon: 'fa-calendar-day' },
  { key: 'listas-precios', label: 'Precios', href: '/admin/listas-precios', match: ['listas-precios'], icon: 'fa-tags' },
  { key: 'stock', label: 'Productos', href: '/admin/productos', match: ['stock', 'productos'], icon: 'fa-boxes-stacked' },
  { key: 'bulk-edit', label: 'Ed. Masiva', href: '/admin/bulk-edit', match: ['bulk-edit'], icon: 'fa-table-list' },
  { key: 'stock-manage', label: 'Gestión Stock', href: '/admin/stock-manage', match: ['stock-manage'], icon: 'fa-warehouse' },
  { key: 'clientes', label: 'Clientes', href: '/admin/clientes', match: ['clientes'], icon: 'fa-user-group' },
  { key: 'mapas', label: 'Mapas', href: '/admin/mapas', match: ['mapas'], icon: 'fa-map-location-dot' },
  { key: 'historial', label: 'Historial', href: '/admin/historial', match: ['historial'], icon: 'fa-history' },
  { key: 'reportes', label: 'Reportes', href: '/admin/reportes', match: ['reportes'], icon: 'fa-chart-line' },
  { key: 'ajustes', label: 'Ajustes', href: '/admin/ajustes', match: ['ajustes'], icon: 'fa-gear' },
  { key: 'arca', label: 'ARCA', href: '/admin/arca', match: ['arca', 'afip'], icon: 'fa-file-invoice' },
];

export function AdminNav({ activeTab }: { activeTab: string }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (localStorage.getItem('admin_nav_collapsed') === '1' && window.innerWidth >= 1024) {
      setCollapsed(true);
    }
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('admin_nav_collapsed', next ? '1' : '0');
  };

  const isActive = (match: string[]) => match.includes(activeTab) || match.some((m) => pathname.includes(m));

  return (
    <nav id="admin-navbar">
      <aside
        className={`hidden lg:flex fixed top-0 left-0 bottom-0 flex-col z-[999] bg-nav-bg text-white border-r border-nav-hover transition-all duration-300 overflow-y-auto ${collapsed ? 'w-[75px]' : 'w-[260px]'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-nav-hover">
          {!collapsed && <span className="font-bold text-sm">Mi Negocio</span>}
          <button type="button" onClick={toggle} className="w-9 h-9 rounded-md bg-nav-hover border border-gray-600 flex items-center justify-center text-nav-text hover:text-white">
            <i className={`fa-solid fa-chevron-left transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>
        <div className="p-3 flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              title={item.label}
              className={`flex items-center px-4 py-3 rounded-lg text-nav-text hover:bg-nav-hover hover:text-white transition-colors ${isActive(item.match) ? 'bg-nav-active text-white' : ''}`}
            >
              <i className={`fa-solid ${item.icon} w-6 text-center text-lg`} />
              {!collapsed && <span className="ml-4 text-sm">{item.label}</span>}
            </Link>
          ))}
        </div>
      </aside>

      <div className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-nav-bg flex justify-around items-center z-[1001] border-t border-gray-800">
        {navItems.slice(0, 5).map((item) => (
          <Link key={item.key} href={item.href} className={`flex flex-col items-center text-[0.65rem] flex-1 ${isActive(item.match) ? 'text-nav-active' : 'text-nav-text'}`}>
            <i className={`fa-solid ${item.icon} text-lg mb-1`} />
            <span>{item.label.split(' ')[0]}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

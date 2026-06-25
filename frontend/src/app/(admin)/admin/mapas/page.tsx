'use client';

import { useState, useEffect, useRef } from 'react';
import { useAppStore } from '@/store/appStore';
import type { Client } from '@distribuidora/shared';

// Nominatim geocoding with simple in-memory cache
const geocodeCache: Record<string, { lat: number; lng: number } | null> = {};

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  if (address in geocodeCache) return geocodeCache[address];
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
    const data = await res.json();
    const result = data[0] ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) } : null;
    geocodeCache[address] = result;
    return result;
  } catch {
    geocodeCache[address] = null;
    return null;
  }
}

// Leaflet map component - loaded dynamically to avoid SSR issues
function LeafletMap({ clients }: { clients: Client[] }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<unknown>(null);

  useEffect(() => {
    let L: typeof import('leaflet') | null = null;

    const initMap = async () => {
      if (!mapRef.current || mapInstanceRef.current) return;

      // Dynamically import Leaflet CSS
      if (!document.querySelector('link[href*="leaflet"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      // Dynamic import
      L = (await import('leaflet')).default;

      // Fix default icon paths
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      });

      const map = L.map(mapRef.current).setView([-38.5545, -58.7396], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map);

      for (const client of clients) {
        if (client.lat && client.lng) {
          L.marker([client.lat, client.lng])
            .addTo(map)
            .bindPopup(`<strong>${client.name}</strong><br>${client.address ?? ''}<br><em>${client.tax ?? ''}</em>`);
        }
      }

      mapInstanceRef.current = map;
    };

    initMap();

    return () => {
      if (mapInstanceRef.current) {
        (mapInstanceRef.current as import('leaflet').Map).remove();
        mapInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mapRef} className="h-[400px] rounded-xl overflow-hidden z-0" />;
}

export default function MapasPage() {
  const clients = useAppStore((s) => s.clients);
  const saveClient = useAppStore((s) => s.saveClient);
  const setToast = useAppStore((s) => s.setToast);

  const [geocoding, setGeocoding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showMap, setShowMap] = useState(false);

  const withCoords = clients.filter((c) => c.lat && c.lng);
  const withoutCoords = clients.filter((c) => !c.lat || !c.lng);

  const geocodeAll = async () => {
    setGeocoding(true);
    setProgress(0);
    let done = 0;
    for (const client of withoutCoords) {
      if (!client.address) { done++; setProgress(done); continue; }
      const coords = await geocodeAddress(client.address);
      if (coords) {
        try {
          await saveClient({ ...client, lat: coords.lat, lng: coords.lng });
        } catch {
          /* silent */
        }
      }
      done++;
      setProgress(done);
      await new Promise((r) => setTimeout(r, 1100)); // Nominatim rate limit: 1 req/s
    }
    setGeocoding(false);
    setToast(`Geocodificación completa: ${withCoords.length + done} clientes`);
  };

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-map-location-dot text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Mapas de clientes</h1>
            <p className="text-gray-500 text-sm">Visualización geográfica de la cartera de clientes</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-gray-400 text-xs">Total clientes</p>
            <p className="font-bold text-lg">{clients.length}</p>
          </div>
          <div className="bg-green-50 rounded-xl p-3">
            <p className="text-gray-400 text-xs">Con coordenadas</p>
            <p className="font-bold text-lg text-green-700">{withCoords.length}</p>
          </div>
          <div className="bg-yellow-50 rounded-xl p-3">
            <p className="text-gray-400 text-xs">Sin geocodificar</p>
            <p className="font-bold text-lg text-yellow-700">{withoutCoords.length}</p>
          </div>
        </div>
      </header>

      {withoutCoords.length > 0 && (
        <div className="admin-card">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-bold text-gray-700">Geocodificación pendiente</h2>
              <p className="text-sm text-gray-500 mt-1">
                {withoutCoords.length} clientes sin coordenadas. Se usará Nominatim (OpenStreetMap) con un rate limit de 1 req/seg.
              </p>
            </div>
            <button onClick={geocodeAll} disabled={geocoding} className="btn-primary whitespace-nowrap flex-shrink-0">
              {geocoding
                ? <><i className="fa-solid fa-spinner fa-spin mr-2" />{progress}/{withoutCoords.length}</>
                : <><i className="fa-solid fa-location-crosshairs mr-2" />Geocodificar</>}
            </button>
          </div>
          {geocoding && (
            <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${(progress / withoutCoords.length) * 100}%` }} />
            </div>
          )}
        </div>
      )}

      <div className="admin-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-700">Mapa de clientes ({withCoords.length} marcadores)</h2>
          <button onClick={() => setShowMap((v) => !v)} className="btn-secondary text-sm">
            {showMap ? 'Ocultar mapa' : 'Mostrar mapa'}
          </button>
        </div>

        {showMap && withCoords.length > 0 && <LeafletMap clients={withCoords} />}
        {showMap && withCoords.length === 0 && (
          <div className="text-center py-10 text-gray-400">
            <i className="fa-solid fa-map-location-dot text-4xl mb-3" />
            <p>No hay clientes con coordenadas todavía</p>
          </div>
        )}

        {!showMap && (
          <div className="overflow-x-auto">
            <table className="table-admin">
              <thead><tr><th>Cliente</th><th>Dirección</th><th>Condición</th><th>Coordenadas</th></tr></thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="font-medium text-sm">{c.name}</td>
                    <td className="text-sm text-gray-500">{c.address ?? '—'}</td>
                    <td><span className="text-xs bg-gray-100 rounded px-2 py-0.5">{c.tax ?? '—'}</span></td>
                    <td>
                      {c.lat && c.lng
                        ? <span className="text-xs text-green-600 font-mono">{c.lat.toFixed(4)}, {c.lng.toFixed(4)}</span>
                        : <span className="text-xs text-yellow-600">Sin geocodificar</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

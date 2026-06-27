'use client';

import { useState } from 'react';
import { useAppStore } from '@/store/appStore';
import { apiFetch, apiUpload } from '@/lib/api';
import type { Slide } from '@distribuidora/shared';

function generateId() { return Date.now().toString(36); }

export default function AjustesPage() {
  const slides = useAppStore((s) => s.slides);
  const images = useAppStore((s) => s.uploadedImages);
  const loadBootstrap = useAppStore((s) => s.loadBootstrap);
  const persistData = useAppStore((s) => s.persistData);
  const setToast = useAppStore((s) => s.setToast);

  const [tab, setTab] = useState<'slides' | 'imagenes' | 'datos'>('slides');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [slideEdits, setSlideEdits] = useState<Record<string | number, Partial<Slide>>>({});

  // Slide handlers
  const updateSlide = (id: number | string | undefined, field: keyof Slide, value: string | number | boolean) => {
    const key = id ?? 'new';
    setSlideEdits((prev) => ({ ...prev, [key]: { ...(prev[key] ?? {}), [field]: value } }));
  };

  const getSlideVal = (slide: Slide, field: keyof Slide) => {
    const key = slide.id ?? 'new';
    const edit = slideEdits[key];
    if (edit && field in edit) return edit[field];
    return slide[field];
  };

  const saveSlides = async () => {
    setSaving(true);
    try {
      const merged = slides.map((s) => {
        const key = s.id ?? 'new';
        return { ...s, ...(slideEdits[key] ?? {}) };
      });
      await apiFetch('/slides', { method: 'PUT', body: JSON.stringify(merged) });
      await loadBootstrap();
      setSlideEdits({});
      setToast('Slides guardados');
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  const deleteSlide = async (id: number | undefined) => {
    if (!id || !confirm('¿Eliminar este slide?')) return;
    try {
      await apiFetch('/slides', { method: 'DELETE', body: JSON.stringify({ id }) });
      await loadBootstrap();
      setToast('Slide eliminado');
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  const addSlide = async () => {
    try {
      await apiFetch('/slides', { method: 'POST', body: JSON.stringify({ image_url: '', title: 'Nuevo slide', sort_order: slides.length, is_active: 1 }) });
      await loadBootstrap();
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  // Image upload
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await apiUpload('/images/upload', file);
      await loadBootstrap();
      setToast('Imagen subida');
    } catch (err) {
      setToast('Error al subir imagen');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const deleteImage = async (id: number | undefined) => {
    if (!id || !confirm('¿Eliminar esta imagen?')) return;
    try {
      await apiFetch(`/images/${id}`, { method: 'DELETE' });
      await loadBootstrap();
      setToast('Imagen eliminada');
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  // Export data
  const exportData = async () => {
    try {
      const [products, clients, orders, invoices, price_lists] = await Promise.all([
        apiFetch('/products'),
        apiFetch('/clients'),
        apiFetch('/orders'),
        apiFetch('/invoices'),
        apiFetch('/price-lists'),
      ]);
      const data = { products, clients, orders, invoices, price_lists, exportDate: new Date().toISOString() };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `distribuidora-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setToast('Datos exportados');
    } catch (e) {
      setToast('Error al exportar');
    }
  };

  // Import data
  const [importing, setImporting] = useState(false);
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('¿Importar datos? Esto agregará/actualizará registros sin borrar los existentes.')) {
      e.target.value = '';
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const payload: Record<string, unknown> = {};
      if (Array.isArray(data.products) && data.products.length) payload.products = data.products;
      if (Array.isArray(data.clients) && data.clients.length) payload.clients = data.clients;
      if (Array.isArray(data.orders) && data.orders.length) payload.orders = data.orders;
      if (Array.isArray(data.invoices) && data.invoices.length) payload.invoices = data.invoices;
      if (Array.isArray(data.price_lists) && data.price_lists.length) payload.price_lists = data.price_lists;
      await apiFetch('/state', { method: 'PUT', body: JSON.stringify(payload) });
      await persistData({ skipCatalog: false });
      const counts = Object.entries(payload).map(([k, v]) => `${(v as unknown[]).length} ${k}`).join(', ');
      setToast(`Importado: ${counts}`);
    } catch (err) {
      setToast('Error al importar: ' + (err instanceof Error ? err.message : 'archivo inválido'));
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
          <i className="fa-solid fa-gear text-xl" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ajustes</h1>
          <p className="text-gray-500 text-sm">Slides, imágenes y exportación de datos</p>
        </div>
      </header>

      <div className="admin-card">
        <div className="flex gap-2 mb-6 border-b">
          {[
            { key: 'slides', label: 'Slides del banner' },
            { key: 'imagenes', label: 'Imágenes' },
            { key: 'datos', label: 'Datos' },
          ].map((t) => (
            <button key={t.key} onClick={() => setTab(t.key as typeof tab)}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === t.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'slides' && (
          <div className="space-y-4">
            <div className="flex justify-between">
              <p className="text-sm text-gray-500">{slides.length} slides configurados</p>
              <div className="flex gap-2">
                <button onClick={addSlide} className="btn-secondary text-sm"><i className="fa-solid fa-plus mr-1" />Agregar</button>
                <button onClick={saveSlides} disabled={saving || !Object.keys(slideEdits).length} className="btn-primary text-sm disabled:opacity-40">
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </div>

            {slides.map((slide) => (
              <div key={slide.id ?? 'new'} className="border rounded-xl p-4 space-y-3">
                <div className="flex items-start gap-4">
                  {(getSlideVal(slide, 'image_url') as string) && (
                    <img src={getSlideVal(slide, 'image_url') as string} alt="" className="w-32 h-20 object-cover rounded-lg flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  )}
                  <div className="flex-1 space-y-2">
                    <input
                      className="input-field text-sm"
                      placeholder="URL de imagen"
                      value={(getSlideVal(slide, 'image_url') as string) ?? ''}
                      onChange={(e) => updateSlide(slide.id, 'image_url', e.target.value)}
                    />
                    <input
                      className="input-field text-sm"
                      placeholder="Título (opcional)"
                      value={(getSlideVal(slide, 'title') as string) ?? ''}
                      onChange={(e) => updateSlide(slide.id, 'title', e.target.value)}
                    />
                    <div className="flex items-center gap-4 text-sm">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!(getSlideVal(slide, 'is_active') as number | boolean)}
                          onChange={(e) => updateSlide(slide.id, 'is_active', e.target.checked ? 1 : 0)}
                        />
                        Activo
                      </label>
                      <label className="flex items-center gap-2">
                        Orden:
                        <input
                          type="number"
                          className="input-field py-0.5 w-16 text-sm"
                          value={(getSlideVal(slide, 'sort_order') as number) ?? 0}
                          onChange={(e) => updateSlide(slide.id, 'sort_order', Number(e.target.value))}
                        />
                      </label>
                    </div>
                  </div>
                  <button onClick={() => deleteSlide(slide.id as number)} className="text-red-400 hover:text-red-600 p-1">
                    <i className="fa-solid fa-trash" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'imagenes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-gray-500">{images.length} imágenes subidas</p>
              <label className="btn-primary text-sm cursor-pointer">
                {uploading ? 'Subiendo...' : <><i className="fa-solid fa-upload mr-1" />Subir imagen</>}
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
              </label>
            </div>

            {images.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No hay imágenes subidas</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {images.map((img) => (
                  <div key={img.id} className="group relative">
                    <img src={img.url} alt={img.original_name ?? ''} className="w-full aspect-square object-cover rounded-xl border border-gray-100" onError={(e) => { (e.target as HTMLImageElement).src = ''; }} />
                    <div className="absolute inset-0 bg-black/50 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button onClick={() => { navigator.clipboard.writeText(img.url); setToast('URL copiada'); }}
                        className="p-1.5 bg-white/20 rounded text-white text-xs" title="Copiar URL">
                        <i className="fa-solid fa-copy" />
                      </button>
                      <button onClick={() => deleteImage(img.id)} className="p-1.5 bg-red-500/80 rounded text-white text-xs" title="Eliminar">
                        <i className="fa-solid fa-trash" />
                      </button>
                    </div>
                    <p className="text-xs text-gray-400 truncate mt-1">{img.original_name ?? img.filename}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'datos' && (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
              <i className="fa-solid fa-info-circle mr-2" />
              Exportá e importá todos los datos: productos, clientes, pedidos, facturas y listas de precios.
              La importación es <strong>aditiva</strong> — nunca borra registros existentes.
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="border rounded-xl p-4 space-y-2">
                <h3 className="font-semibold text-sm">Exportar</h3>
                <p className="text-xs text-gray-500">Descarga un archivo JSON con todos los datos actuales.</p>
                <button onClick={exportData} className="btn-primary text-sm w-full">
                  <i className="fa-solid fa-download mr-2" />Exportar datos (JSON)
                </button>
              </div>

              <div className="border rounded-xl p-4 space-y-2">
                <h3 className="font-semibold text-sm">Importar</h3>
                <p className="text-xs text-gray-500">Importa datos desde un JSON exportado previamente (o desde el sistema PHP).</p>
                <label className={`btn-secondary text-sm w-full cursor-pointer flex items-center justify-center gap-2 ${importing ? 'opacity-50 pointer-events-none' : ''}`}>
                  <i className="fa-solid fa-upload mr-1" />
                  {importing ? 'Importando...' : 'Importar datos (JSON)'}
                  <input type="file" accept=".json,application/json" className="hidden" onChange={handleImport} disabled={importing} />
                </label>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
              <strong>Formato esperado del JSON:</strong> el archivo debe contener claves <code>products</code>, <code>clients</code>, <code>orders</code>, <code>invoices</code> y/o <code>price_lists</code> como arrays.
              Compatible con los exports de esta aplicación y con backups del sistema PHP anterior.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

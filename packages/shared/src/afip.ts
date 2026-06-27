// Normaliza cualquier representación del tipo de comprobante a la letra AFIP.
// Acepta: 'a' | 'b' | 'c' (cualquier capitalización), 'Factura A/B/C', 'factura c', etc.
// Devuelve null para comprobantes NO fiscales (Presupuesto, Pedido, 'x') o valores inválidos.
export function afipDocLetter(value: unknown): 'a' | 'b' | 'c' | null {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return null;

  // "factura c", "factura  a", etc.
  const facturaMatch = raw.match(/factura\s*([abc])\b/);
  if (facturaMatch) return facturaMatch[1] as 'a' | 'b' | 'c';

  // Letra suelta: "a" / "b" / "c"
  if (raw === 'a' || raw === 'b' || raw === 'c') return raw;

  // No fiscal: presupuesto, pedido, 'x', etc.
  return null;
}

// Letras de comprobante que puede emitir el emisor según su condición fiscal.
// Responsable Inscripto → A y B. Monotributista / Exento / desconocido → solo C.
export function allowedDocLetters(tipoContribuyente?: string): ('a' | 'b' | 'c')[] {
  const t = String(tipoContribuyente ?? '').trim().toLowerCase();
  if (t.includes('responsable') || t.includes('inscripto')) return ['a', 'b'];
  return ['c'];
}

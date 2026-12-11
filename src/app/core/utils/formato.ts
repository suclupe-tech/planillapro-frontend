/** "2026-03-01" → "01/03/2026". Sin pasar por Date: new Date("2026-03-01") se lee en UTC y en Perú mostraba el día anterior. */
export function formatearFecha(fecha: string | null | undefined): string {
  if (!fecha) return '-';
  const [anio, mes, dia] = fecha.substring(0, 10).split('-');
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : fecha;
}

/** "JUAN  pérez" → "Juan Pérez". */
export function formatearTextoNombre(texto: string | null): string {
  return (texto || '')
    .toLowerCase()
    .trim()
    .split(' ')
    .filter(palabra => palabra.length > 0)
    .map(palabra => palabra.charAt(0).toUpperCase() + palabra.slice(1))
    .join(' ');
}

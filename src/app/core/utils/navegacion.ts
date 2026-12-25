/**
 * Pantalla a la que volver después de iniciar sesión, solo si es una ruta interna ("/algo").
 * Rechaza "//otro-sitio", "/\\otro-sitio", URLs completas y el propio login: un enlace manipulado
 * no puede llevar a nadie fuera de la aplicación.
 */
export function rutaDeRegreso(valor: string | null | undefined): string | null {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//') || valor.startsWith('/\\')) {
    return null;
  }
  if (valor.startsWith('/login') || /[\s\u0000-\u001f]/.test(valor)) {
    return null;
  }
  return valor;
}

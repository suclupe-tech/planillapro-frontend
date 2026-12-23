/**
 * Qué pantallas ve cada rol. Refleja los permisos del backend (SecurityConfig):
 * si una pantalla llama a un endpoint que el rol no puede usar, no aparece en su menú.
 */
export const ROLES_EMPRESA = ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR'] as const;

export interface OpcionMenu {
  ruta: string;
  texto: string;
  icono: string;
  roles: string[];
}

export const MENU: OpcionMenu[] = [
  { ruta: '/dashboard', texto: 'Dashboard', icono: 'bi-grid', roles: ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR'] },
  { ruta: '/trabajadores', texto: 'Trabajadores', icono: 'bi-people', roles: ['ADMIN_EMPRESA', 'RRHH'] },
  { ruta: '/asistencia', texto: 'Asistencia', icono: 'bi-calendar-check', roles: ['ADMIN_EMPRESA', 'RRHH'] },
  { ruta: '/planillas', texto: 'Planillas', icono: 'bi-file-earmark-text', roles: ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR'] },
  { ruta: '/conceptos', texto: 'Conceptos', icono: 'bi-list-check', roles: ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR'] },
  { ruta: '/reportes', texto: 'Reportes', icono: 'bi-bar-chart', roles: ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR'] },
  { ruta: '/auditoria', texto: 'Auditoría', icono: 'bi-clock-history', roles: ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR'] },
  { ruta: '/usuarios', texto: 'Usuarios y accesos', icono: 'bi-person-gear', roles: ['ADMIN_EMPRESA'] },
  { ruta: '/empresas', texto: 'Mi empresa', icono: 'bi-building', roles: ['ADMIN_EMPRESA'] },
  { ruta: '/plataforma', texto: 'Empresas clientes', icono: 'bi-buildings', roles: ['SUPER_ADMIN'] }
];

export function rolActual(): string {
  return localStorage.getItem('rolNombre') || '';
}

/** Primera pantalla del rol: el operador va a su panel, el resto al dashboard. */
export function inicioDelRol(rol: string = rolActual()): string {
  return rol === 'SUPER_ADMIN' ? '/plataforma' : '/dashboard';
}

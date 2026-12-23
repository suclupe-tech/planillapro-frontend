import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { MENU, inicioDelRol, rolActual } from '../permisos';

/**
 * Deja entrar a una pantalla solo a los roles de su opción de menú.
 * Si el rol no la tiene, lo lleva a su pantalla de inicio (no a una página con errores 403).
 */
export const rolGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const router = inject(Router);
  const ruta = '/' + (route.routeConfig?.path || '');
  const opcion = MENU.find(o => o.ruta === ruta);
  const rol = rolActual();

  if (!opcion || opcion.roles.includes(rol)) {
    return true;
  }
  const inicio = inicioDelRol(rol);
  return ruta === inicio ? true : router.parseUrl(inicio);
};

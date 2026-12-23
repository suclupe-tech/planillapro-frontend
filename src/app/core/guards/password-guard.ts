import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

/**
 * Mientras la contraseña sea la que asignó otra persona, solo se puede ir a cambiarla.
 * (El servidor igual rechaza cualquier otra operación: esto solo evita pantallas con errores.)
 */
export const passwordGuard: CanActivateFn = () => {
  return inject(Auth).debeCambiarPassword() ? inject(Router).parseUrl('/cambiar-password') : true;
};

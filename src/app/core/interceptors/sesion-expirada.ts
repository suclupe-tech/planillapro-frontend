import { Injectable, Injector } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { Auth } from '../services/auth';
import { SuscripcionService } from '../services/suscripcion';

/**
 * Si el backend responde 401 a una petición que llevaba token, la sesión ya no sirve (venció, se cambió
 * la contraseña, se desactivó el usuario o se suspendió la empresa): se borra y se vuelve al login,
 * recordando la pantalla para regresar a ella después de entrar.
 *
 * Si responde 403 SUSCRIPCION_VENCIDA (la cuenta pasó a solo lectura mientras se usaba), recarga el
 * estado de la suscripción para que aparezca el aviso que lo explica.
 *
 * No actúa en el login (un 401 ahí es "credenciales incorrectas") ni en peticiones sin token.
 */
@Injectable()
export class SesionExpiradaInterceptor implements HttpInterceptor {
  /** Evita varias redirecciones cuando fallan a la vez las peticiones de una misma pantalla. */
  private redirigiendo = false;

  // El servicio de suscripción usa HttpClient: se obtiene al usarlo para no crear una dependencia circular.
  constructor(private auth: Auth, private router: Router, private injector: Injector) { }

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(req).pipe(
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401
            && req.headers.has('Authorization') && !req.url.includes('/auth/')) {
          this.volverAlLogin();
        }
        if (error instanceof HttpErrorResponse && error.status === 403 && error.error?.error === 'SUSCRIPCION_VENCIDA') {
          this.injector.get(SuscripcionService).cargar();
        }
        return throwError(() => error);
      })
    );
  }

  private volverAlLogin(): void {
    if (this.redirigiendo || this.router.url.startsWith('/login')) {
      return;
    }
    this.redirigiendo = true;
    const volverA = this.router.url;
    this.auth.cerrarSesion();
    this.router.navigate(['/login'], { queryParams: { sesion: 'expirada', volver: volverA } })
      .finally(() => this.redirigiendo = false);
  }
}

import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { Auth } from '../services/auth';

/**
 * Si el backend responde 401 a una petición que llevaba token, la sesión ya no sirve (venció, se cambió
 * la contraseña, se desactivó el usuario o se suspendió la empresa): se borra y se vuelve al login,
 * recordando la pantalla para regresar a ella después de entrar.
 *
 * No actúa en el login (un 401 ahí es "credenciales incorrectas") ni en peticiones sin token.
 */
@Injectable()
export class SesionExpiradaInterceptor implements HttpInterceptor {
  /** Evita varias redirecciones cuando fallan a la vez las peticiones de una misma pantalla. */
  private redirigiendo = false;

  constructor(private auth: Auth, private router: Router) { }

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(req).pipe(
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401
            && req.headers.has('Authorization') && !req.url.includes('/auth/')) {
          this.volverAlLogin();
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

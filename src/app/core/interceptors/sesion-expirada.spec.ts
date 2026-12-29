import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, HttpClient, HttpHeaders, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { SesionExpiradaInterceptor } from './sesion-expirada';
import { environment } from '../../../environments/environment';

describe('SesionExpiradaInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let router: jasmine.SpyObj<Router> & { url: string };

  const conToken = { headers: new HttpHeaders({ Authorization: 'Bearer abc' }) };
  const ignorar = { error: () => undefined };

  beforeEach(() => {
    router = Object.assign(jasmine.createSpyObj<Router>('Router', ['navigate']), { url: '/auditoria' });
    router.navigate.and.returnValue(Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: SesionExpiradaInterceptor, multi: true },
        { provide: Router, useValue: router }
      ]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    localStorage.setItem('token', 'abc');
    localStorage.setItem('rolNombre', 'RRHH');
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  function responder(url: string, status: number) {
    backend.expectOne(url).flush({ message: 'x' }, { status, statusText: 'x' });
  }

  it('con 401 en una petición con token: borra la sesión y va al login recordando la pantalla', () => {
    http.get('/api/trabajadores', conToken).subscribe(ignorar);
    responder('/api/trabajadores', 401);

    expect(localStorage.getItem('token')).toBeNull();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login'],
      { queryParams: { sesion: 'expirada', volver: '/auditoria' } });
  });

  it('el error igual llega a la pantalla que hizo la petición', () => {
    let status = 0;
    http.get('/api/trabajadores', conToken).subscribe({ error: e => status = e.status });
    responder('/api/trabajadores', 401);
    expect(status).toBe(401);
  });

  it('con un 401 del login (credenciales incorrectas) no redirige, aunque quede un token viejo', () => {
    http.post('/api/auth/login', {}, conToken).subscribe(ignorar);
    responder('/api/auth/login', 401);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBe('abc');
  });

  it('con 403 (rol sin permiso) no cierra la sesión', () => {
    http.get('/api/usuarios', conToken).subscribe(ignorar);
    responder('/api/usuarios', 403);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBe('abc');
  });

  it('sin token (por ejemplo, el acceso demo) no redirige', () => {
    http.get('/api/demo/acceso').subscribe(ignorar);
    responder('/api/demo/acceso', 401);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('si fallan varias peticiones a la vez, redirige una sola vez', () => {
    http.get('/api/a', conToken).subscribe(ignorar);
    http.get('/api/b', conToken).subscribe(ignorar);
    http.get('/api/c', conToken).subscribe(ignorar);
    responder('/api/a', 401);
    responder('/api/b', 401);
    responder('/api/c', 401);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('si ya está en el login, no vuelve a redirigir', () => {
    router.url = '/login?sesion=expirada';
    http.get('/api/a', conToken).subscribe(ignorar);
    responder('/api/a', 401);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('con 403 SUSCRIPCION_VENCIDA recarga el estado de la suscripción para mostrar el aviso, sin cerrar la sesión', () => {
    http.post('/api/periodos-planilla', {}, conToken).subscribe(ignorar);
    backend.expectOne('/api/periodos-planilla').flush(
      { error: 'SUSCRIPCION_VENCIDA', message: 'solo lectura' }, { status: 403, statusText: 'x' });

    backend.expectOne(`${environment.apiUrl}/suscripcion`).flush({ estado: 'SOLO_LECTURA', mensaje: 'solo lectura' });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBe('abc');
  });
});

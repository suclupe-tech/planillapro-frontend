import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { rolGuard } from './rol-guard';

describe('rolGuard', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    router = TestBed.inject(Router);
  });
  afterEach(() => localStorage.clear());

  function entrar(rol: string, path: string): boolean | UrlTree {
    localStorage.setItem('rolNombre', rol);
    const ruta = { routeConfig: { path } } as unknown as ActivatedRouteSnapshot;
    return TestBed.runInInjectionContext(
      () => rolGuard(ruta, {} as RouterStateSnapshot)) as boolean | UrlTree;
  }

  it('deja entrar a una pantalla de su rol', () => {
    expect(entrar('ADMIN_EMPRESA', 'usuarios')).toBeTrue();
    expect(entrar('RRHH', 'asistencia')).toBeTrue();
  });

  it('lleva a su inicio (no a una página con 403) si la pantalla no es de su rol', () => {
    expect(router.serializeUrl(entrar('RRHH', 'usuarios') as UrlTree)).toBe('/dashboard');
    expect(router.serializeUrl(entrar('CONTADOR', 'trabajadores') as UrlTree)).toBe('/dashboard');
    expect(router.serializeUrl(entrar('SUPER_ADMIN', 'planillas') as UrlTree)).toBe('/plataforma');
    expect(router.serializeUrl(entrar('ADMIN_EMPRESA', 'plataforma') as UrlTree)).toBe('/dashboard');
  });

  it('no bloquea rutas que no son del menú (por ejemplo, cambiar contraseña)', () => {
    expect(entrar('CONTADOR', 'cambiar-password')).toBeTrue();
  });
});

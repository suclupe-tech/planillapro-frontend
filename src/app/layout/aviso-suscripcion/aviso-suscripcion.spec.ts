import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { AvisoSuscripcion } from './aviso-suscripcion';
import { Suscripcion, SuscripcionService } from '../../core/services/suscripcion';

describe('AvisoSuscripcion', () => {
  let fixture: ComponentFixture<AvisoSuscripcion>;
  let estado: BehaviorSubject<Suscripcion | null>;
  let servicio: { estado$: BehaviorSubject<Suscripcion | null>; cargar: jasmine.Spy };

  const s = (estado: Suscripcion['estado'], mensaje: string | null, pagadoHasta = '2027-01-18'): Suscripcion =>
    ({ estado, mensaje, pagadoHasta, diasRestantes: 3, soloLecturaDesde: null });

  function crear(rol = 'ADMIN_EMPRESA'): HTMLElement {
    localStorage.setItem('rolNombre', rol);
    estado = new BehaviorSubject<Suscripcion | null>(null);
    servicio = { estado$: estado, cargar: jasmine.createSpy('cargar') };
    TestBed.configureTestingModule({
      declarations: [AvisoSuscripcion],
      providers: [{ provide: SuscripcionService, useValue: servicio }]
    });
    fixture = TestBed.createComponent(AvisoSuscripcion);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function mostrar(valor: Suscripcion | null): void {
    estado.next(valor);
    fixture.detectChanges();
  }

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('carga el estado al iniciar, salvo para el operador de la plataforma', () => {
    crear();
    expect(servicio.cargar).toHaveBeenCalled();
    TestBed.resetTestingModule();
    crear('SUPER_ADMIN');
    expect(servicio.cargar).not.toHaveBeenCalled();
  });

  it('sin mensaje (al día o sin control) no muestra nada', () => {
    const el = crear();
    mostrar(s('AL_DIA', null));
    expect(el.querySelector('.aviso-suscripcion')).toBeNull();
  });

  it('por vencer: muestra el aviso y se puede cerrar; vuelve si cambia la fecha', () => {
    const el = crear();
    mostrar(s('POR_VENCER', 'Tu suscripción vence el 18/01/2027'));
    expect(el.querySelector('.aviso-suscripcion.por-vencer')?.textContent).toContain('vence el 18/01/2027');

    (el.querySelector('.cerrar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.aviso-suscripcion')).toBeNull();

    mostrar(s('EN_GRACIA', 'Tu suscripción venció', '2027-01-18'));
    expect(el.querySelector('.aviso-suscripcion.gracia')).not.toBeNull();
  });

  it('solo lectura: no se puede cerrar', () => {
    const el = crear();
    mostrar(s('SOLO_LECTURA', 'La cuenta está en solo lectura'));
    expect(el.querySelector('.aviso-suscripcion.solo-lectura')?.textContent).toContain('Cuenta en solo lectura');
    expect(el.querySelector('.cerrar')).toBeNull();
  });

  it('a quien no es administrador le dice que avise al administrador', () => {
    const el = crear('RRHH');
    mostrar(s('POR_VENCER', 'Tu suscripción vence pronto'));
    expect(el.textContent).toContain('Avísale al administrador');
  });
});

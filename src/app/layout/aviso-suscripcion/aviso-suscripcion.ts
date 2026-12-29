import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Suscripcion, SuscripcionService } from '../../core/services/suscripcion';

const CLAVE_CERRADO = 'avisoSuscripcionCerrado';

/**
 * Aviso arriba de cada pantalla cuando la suscripción de la empresa está por vencer, venció
 * (días de gracia) o quedó en solo lectura. Los dos primeros se pueden cerrar hasta la próxima sesión;
 * el de solo lectura no, porque explica por qué no se pueden guardar cambios.
 */
@Component({
  selector: 'app-aviso-suscripcion',
  standalone: false,
  templateUrl: './aviso-suscripcion.html',
  styleUrl: './aviso-suscripcion.scss',
})
export class AvisoSuscripcion implements OnInit, OnDestroy {
  suscripcion: Suscripcion | null = null;
  esAdministrador = localStorage.getItem('rolNombre') === 'ADMIN_EMPRESA';

  private sub?: Subscription;

  constructor(private suscripcionService: SuscripcionService) { }

  ngOnInit(): void {
    this.sub = this.suscripcionService.estado$.subscribe(s => this.suscripcion = s);
    if (localStorage.getItem('rolNombre') !== 'SUPER_ADMIN') {
      this.suscripcionService.cargar();
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get visible(): boolean {
    const s = this.suscripcion;
    return !!s?.mensaje && (s.estado === 'SOLO_LECTURA' || sessionStorage.getItem(CLAVE_CERRADO) !== this.clave(s));
  }

  get sePuedeCerrar(): boolean {
    return this.suscripcion?.estado !== 'SOLO_LECTURA';
  }

  cerrar(): void {
    if (this.suscripcion) {
      sessionStorage.setItem(CLAVE_CERRADO, this.clave(this.suscripcion));
    }
  }

  /** Si cambia el estado o la fecha, el aviso vuelve a aparecer. */
  private clave(s: Suscripcion): string {
    return `${s.estado}|${s.pagadoHasta}`;
  }
}

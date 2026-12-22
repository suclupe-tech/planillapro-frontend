import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { Trabajador, TrabajadorService, VacacionesTrabajador } from '../../../core/services/trabajador';
import { formatearFecha } from '../../../core/utils/formato';

/** Modal de vacaciones de un trabajador: saldo, registro de periodos e historial. */
@Component({
  selector: 'app-vacaciones-modal',
  standalone: false,
  templateUrl: './vacaciones-modal.html',
  styleUrl: './vacaciones-modal.scss'
})
export class VacacionesModal implements OnInit {
  @Input({ required: true }) trabajador!: Trabajador;
  @Output() cerrar = new EventEmitter<void>();
  /** Se registró o eliminó un periodo: los avisos de la lista deben recargarse. */
  @Output() cambiaron = new EventEmitter<void>();

  readonly formatearFecha = formatearFecha;

  vacaciones: VacacionesTrabajador | null = null;
  nuevaVacacion = { fechaInicio: '', fechaFin: '', observacion: '' };
  guardandoVacacion = false;
  errorVacaciones = '';
  nuevaAcumulacion = { anioServicio: 0, fechaAcuerdo: '', observacion: '' };
  guardandoAcumulacion = false;

  constructor(private trabajadorService: TrabajadorService) { }

  ngOnInit(): void {
    this.recargarVacaciones();
  }

  private recargarVacaciones(): void {
    this.trabajadorService.vacaciones(this.trabajador.id).subscribe({
      next: (datos) => this.vacaciones = datos,
      error: (error) => this.errorVacaciones = error.error?.message || 'No se pudo cargar las vacaciones'
    });
  }

  /** Días calendario del periodo que se está registrando. */
  get diasNuevaVacacion(): number {
    const { fechaInicio, fechaFin } = this.nuevaVacacion;
    if (!fechaInicio || !fechaFin || fechaFin < fechaInicio) {
      return 0;
    }
    return Math.round((Date.parse(fechaFin) - Date.parse(fechaInicio)) / 86_400_000) + 1;
  }

  registrarVacacion(): void {
    if (!this.diasNuevaVacacion) {
      this.errorVacaciones = 'Indica un rango de fechas válido';
      return;
    }
    this.guardandoVacacion = true;
    this.errorVacaciones = '';
    this.trabajadorService.registrarVacacion(this.trabajador.id, this.nuevaVacacion).subscribe({
      next: () => {
        this.guardandoVacacion = false;
        this.nuevaVacacion = { fechaInicio: '', fechaFin: '', observacion: '' };
        this.recargarVacaciones();
        this.cambiaron.emit();
      },
      error: (error) => {
        this.guardandoVacacion = false;
        this.errorVacaciones = error.error?.message || 'No se pudo registrar las vacaciones';
      }
    });
  }

  /** Años de servicio que se pueden acumular: los ya ganados y el que está en curso. */
  get aniosAcumulables(): number[] {
    const total = (this.vacaciones?.saldo.aniosCompletos ?? 0) + 1;
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  registrarAcumulacion(): void {
    const { anioServicio, fechaAcuerdo } = this.nuevaAcumulacion;
    if (!anioServicio || !fechaAcuerdo) {
      this.errorVacaciones = 'Indica el año de servicio y la fecha del acuerdo escrito';
      return;
    }
    this.guardandoAcumulacion = true;
    this.errorVacaciones = '';
    this.trabajadorService.registrarAcumulacion(this.trabajador.id, this.nuevaAcumulacion).subscribe({
      next: () => {
        this.guardandoAcumulacion = false;
        this.nuevaAcumulacion = { anioServicio: 0, fechaAcuerdo: '', observacion: '' };
        this.recargarVacaciones();
        this.cambiaron.emit();
      },
      error: (error) => {
        this.guardandoAcumulacion = false;
        this.errorVacaciones = error.error?.message || 'No se pudo registrar el acuerdo';
      }
    });
  }

  eliminarAcumulacion(acumulacionId: number): void {
    if (!confirm('¿Eliminar este acuerdo de acumulación? Si el plazo normal ya venció, corresponderá la indemnización vacacional.')) {
      return;
    }
    this.trabajadorService.eliminarAcumulacion(this.trabajador.id, acumulacionId).subscribe({
      next: () => {
        this.recargarVacaciones();
        this.cambiaron.emit();
      },
      error: (error) => this.errorVacaciones = error.error?.message || 'No se pudo eliminar'
    });
  }

  eliminarVacacion(vacacionId: number): void {
    if (!confirm('¿Eliminar este periodo de vacaciones?')) {
      return;
    }
    this.trabajadorService.eliminarVacacion(this.trabajador.id, vacacionId).subscribe({
      next: () => {
        this.recargarVacaciones();
        this.cambiaron.emit();
      },
      error: (error) => this.errorVacaciones = error.error?.message || 'No se pudo eliminar'
    });
  }
}

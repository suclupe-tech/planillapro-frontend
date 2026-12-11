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

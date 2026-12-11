import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { MotivoCese, Trabajador, TrabajadorService } from '../../../core/services/trabajador';
import { Boleta, FormatoBoleta, LineaBoleta, PlanillaService } from '../../../core/services/planilla';
import { guardarBlob } from '../../../core/utils/archivo';
import { formatearFecha } from '../../../core/utils/formato';

/** Motivos de cese que acepta el backend. */
const MOTIVOS_CESE: { valor: MotivoCese; texto: string }[] = [
  { valor: 'RENUNCIA', texto: 'Renuncia' },
  { valor: 'TERMINO_CONTRATO', texto: 'Término de contrato' },
  { valor: 'MUTUO_DISENSO', texto: 'Mutuo disenso' },
  { valor: 'DESPIDO_ARBITRARIO', texto: 'Despido arbitrario (sin causa justa)' },
  { valor: 'DESPIDO', texto: 'Despido por falta grave' },
  { valor: 'JUBILACION', texto: 'Jubilación' },
  { valor: 'FALLECIMIENTO', texto: 'Fallecimiento' },
  { valor: 'OTRO', texto: 'Otro' }
];

/** Modal "Cese y liquidación": registra el cese y muestra la liquidación calculada. */
@Component({
  selector: 'app-cese-modal',
  standalone: false,
  templateUrl: './cese-modal.html',
  styleUrl: './cese-modal.scss'
})
export class CeseModal implements OnInit {
  @Input({ required: true }) trabajador!: Trabajador;
  @Output() cerrar = new EventEmitter<void>();
  /** El trabajador quedó inactivo: la lista debe recargarse. */
  @Output() liquidado = new EventEmitter<void>();

  readonly motivosCese = MOTIVOS_CESE;
  readonly formatearFecha = formatearFecha;

  fechaCese = '';
  motivoCese: MotivoCese = 'RENUNCIA';
  diasVacacionesPendientes = 0;
  fechaFinContrato = '';
  saldoCese: number | null = null;
  calculandoLiquidacion = false;
  errorLiquidacion = '';
  liquidacion: Boleta | null = null;

  constructor(
    private trabajadorService: TrabajadorService,
    private planillaService: PlanillaService
  ) { }

  ngOnInit(): void {
    const hoy = new Date();
    this.fechaCese = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    this.actualizarSaldoCese();
  }

  /** Propone los días pendientes según el registro de vacaciones a la fecha de cese. */
  actualizarSaldoCese(): void {
    this.saldoCese = null;
    if (!this.fechaCese) {
      return;
    }
    this.trabajadorService.vacaciones(this.trabajador.id, this.fechaCese).subscribe({
      next: (datos) => {
        this.saldoCese = Math.max(0, datos.saldo.pendientes);
        this.diasVacacionesPendientes = this.saldoCese;
      }
    });
  }

  /** Despido arbitrario de un contrato a plazo fijo: la indemnización depende de cuándo terminaba. */
  get pideFinContrato(): boolean {
    return this.motivoCese === 'DESPIDO_ARBITRARIO' && this.trabajador.tipoContrato === 'PLAZO_FIJO';
  }

  calcularLiquidacion(): void {
    if (!this.fechaCese) {
      this.errorLiquidacion = 'Indica la fecha de cese';
      return;
    }
    if (this.pideFinContrato && !this.fechaFinContrato) {
      this.errorLiquidacion = 'Indica la fecha de fin del contrato a plazo fijo';
      return;
    }
    const dias = Number(this.diasVacacionesPendientes) || 0;
    if (dias < 0 || dias > 90) {
      this.errorLiquidacion = 'Los días de vacaciones pendientes deben estar entre 0 y 90';
      return;
    }

    this.calculandoLiquidacion = true;
    this.errorLiquidacion = '';

    this.trabajadorService.liquidar(this.trabajador.id, {
      fechaCese: this.fechaCese,
      motivoCese: this.motivoCese,
      diasVacacionesPendientes: dias,
      fechaFinContrato: this.pideFinContrato ? this.fechaFinContrato : undefined
    }).subscribe({
      next: (liquidacion) => {
        this.liquidacion = liquidacion;
        this.calculandoLiquidacion = false;
        this.liquidado.emit();
      },
      error: (error) => {
        this.errorLiquidacion = error.error?.message || 'No se pudo calcular la liquidación';
        this.calculandoLiquidacion = false;
      }
    });
  }

  descargarLiquidacion(formato: FormatoBoleta): void {
    const l = this.liquidacion;
    if (!l?.periodoPlanillaId) {
      return;
    }
    this.planillaService.descargarBoletaPdf(l.periodoPlanillaId, l.trabajadorId, formato).subscribe({
      next: (blob) => guardarBlob(blob, `liquidacion-${l.trabajadorDocumento}${formato === 'DUPLICADO' ? '-duplicado' : ''}.pdf`),
      error: () => this.errorLiquidacion = 'No se pudo descargar el PDF'
    });
  }

  /** Explicación corta de cada concepto de la liquidación (viene del backend). */
  detalleLinea(linea: LineaBoleta): string | null {
    const obs = linea.observacion || '';
    return obs && !obs.startsWith('Calculado') ? obs.split('\n').join(' · ') : null;
  }
}

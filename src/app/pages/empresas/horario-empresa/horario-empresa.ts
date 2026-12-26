import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DiaHorario, HorarioEmpresa, HorarioService, VersionHorario } from '../../../core/services/horario';
import { formatearFecha } from '../../../core/utils/formato';

const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MAXIMO_SEMANAL = 48;
const CORTOS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

/** Fecha de hoy en la zona del navegador, como "aaaa-mm-dd" (solo hasta que responde el servidor). */
export function hoyIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Horario semanal de la empresa en "Mi empresa". Se guarda aparte de los datos
 * generales porque cambia el cálculo de horas extra de asistencia.
 *
 * Tiene historial: cada cambio rige desde una fecha (hoy, una fecha pasada sin planilla cerrada,
 * o una futura) y cada asistencia se calcula con el horario que regía en su fecha.
 */
@Component({
  selector: 'app-horario-empresa',
  standalone: false,
  templateUrl: './horario-empresa.html',
  styleUrl: './horario-empresa.scss',
})
export class HorarioEmpresaComponent implements OnInit {
  dias: DiaHorario[] = [];
  private original = '';

  cargando = true;
  guardando = false;
  personalizado = false;
  error = '';
  exito = '';
  /** Días libres a cambio que el nuevo horario dejó sin efecto (queda visible hasta cerrarlo). */
  descansosQuitados: string[] = [];

  /** Desde cuándo rige el horario de hoy (null = desde el inicio). */
  vigenteDesde: string | null = null;
  vigenciaMinima: string | null = null;
  versiones: VersionHorario[] = [];
  /** Desde qué fecha regirá el cambio que se está editando. */
  rigeDesde = hoyIso();
  cancelando: string | null = null;
  /** Hoy en Perú según el servidor: el navegador puede estar en otra zona horaria. */
  hoy = hoyIso();

  constructor(private horarioService: HorarioService) { }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.horarioService.obtener().subscribe({
      next: (h) => {
        this.aplicar(h);
        this.cargando = false;
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudo cargar el horario');
        this.cargando = false;
      }
    });
  }

  nombre(dia: number): string {
    return NOMBRES[dia - 1];
  }

  esDescanso(d: DiaHorario): boolean {
    return Number(d.horasJornada) === 0;
  }

  cambiarDescanso(d: DiaHorario, descanso: boolean): void {
    if (descanso) {
      d.horasJornada = 0;
      d.minutosRefrigerio = 0;
    } else {
      d.horasJornada = 8;
      d.minutosRefrigerio = 60;
    }
  }

  /** Hora de salida sugerida si se entra a las 8:00 (ayuda a leer la jornada). */
  salidaDesdeOcho(d: DiaHorario): string {
    const minutos = 8 * 60 + Math.round(Number(d.horasJornada || 0) * 60) + Number(d.minutosRefrigerio || 0);
    const h = Math.floor(minutos / 60) % 24;
    const m = minutos % 60;
    return `${h}:${m.toString().padStart(2, '0')}`;
  }

  get totalSemanal(): number {
    return this.dias.reduce((t, d) => t + Number(d.horasJornada || 0), 0);
  }

  get superaMaximo(): boolean {
    return this.totalSemanal > MAXIMO_SEMANAL;
  }

  get hayCambios(): boolean {
    return this.original !== '' && JSON.stringify(this.normalizar()) !== this.original;
  }

  descartar(): void {
    this.dias = JSON.parse(this.original);
    this.rigeDesde = this.hoy;
    this.error = '';
  }

  fecha(iso: string | null): string {
    return formatearFecha(iso);
  }

  /** "Lu 9 · Ma 9 · ... · Do descanso" */
  resumen(v: VersionHorario): string {
    return v.dias.map(d => `${CORTOS[d.diaSemana - 1]} ${Number(d.horasJornada) === 0 ? 'descanso' : Number(d.horasJornada)}`).join(' · ');
  }

  /** Aviso según la fecha elegida: con recálculo hacia atrás, inmediato o programado. */
  get avisoVigencia(): string {
    if (!this.personalizado) {
      return 'Es el primer horario de la empresa: también se aplica a las asistencias ya registradas'
        + (this.vigenciaMinima ? ` desde el ${this.fecha(this.vigenciaMinima)} (antes hay planillas cerradas).` : '.');
    }
    if (!this.rigeDesde) return '';
    if (this.rigeDesde < this.hoy) {
      return `Se recalcularán las asistencias registradas desde el ${this.fecha(this.rigeDesde)}.`;
    }
    if (this.rigeDesde > this.hoy) {
      return `Queda programado: hasta el ${this.fecha(this.rigeDesde)} sigue rigiendo el horario actual.`;
    }
    return 'Rige desde hoy. Lo anterior se sigue calculando con el horario de entonces.';
  }

  cancelarProgramado(v: VersionHorario): void {
    if (!v.vigenteDesde || !confirm(`¿Cancelar el cambio de horario programado para el ${this.fecha(v.vigenteDesde)}?`)) {
      return;
    }
    this.error = '';
    this.cancelando = v.vigenteDesde;
    this.horarioService.cancelarProgramado(v.vigenteDesde).subscribe({
      next: (h) => {
        this.aplicar(h);
        this.cancelando = null;
        this.mostrarExito('Cambio programado cancelado.');
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudo cancelar el cambio programado');
        this.cancelando = null;
      }
    });
  }

  guardar(): void {
    this.error = '';
    this.exito = '';

    for (const d of this.dias) {
      const horas = Number(d.horasJornada);
      const refrigerio = Number(d.minutosRefrigerio);
      if (d.horasJornada === null || isNaN(horas) || horas < 0 || horas > 24) {
        this.error = `${this.nombre(d.diaSemana)}: la jornada debe estar entre 0 y 24 horas`;
        return;
      }
      if (d.minutosRefrigerio === null || isNaN(refrigerio) || refrigerio < 0 || refrigerio > 240) {
        this.error = `${this.nombre(d.diaSemana)}: el refrigerio debe estar entre 0 y 240 minutos`;
        return;
      }
    }

    if (this.personalizado) {
      if (!this.rigeDesde) {
        this.error = 'Indica desde qué fecha rige el cambio';
        return;
      }
      if (this.vigenciaMinima && this.rigeDesde < this.vigenciaMinima) {
        this.error = `Hay planillas cerradas hasta el día anterior: el cambio puede regir desde el ${this.fecha(this.vigenciaMinima)}`;
        return;
      }
    }

    if (this.superaMaximo && !confirm(
      `El horario suma ${this.totalSemanal} horas semanales y supera la jornada máxima de 48 horas.\n\n`
      + 'Las horas por encima de 48 deben pagarse como horas extra. ¿Guardar de todos modos?'
    )) {
      return;
    }

    this.guardando = true;
    this.descansosQuitados = [];
    const programado = this.personalizado && this.rigeDesde > this.hoy;
    this.horarioService.guardar(this.normalizar(), this.personalizado ? this.rigeDesde : null).subscribe({
      next: (h) => {
        this.aplicar(h);
        this.guardando = false;
        const n = h.asistenciasRecalculadas ?? 0;
        this.mostrarExito((programado ? 'Cambio programado.' : 'Horario guardado.')
          + (n === 0 ? '' : n === 1 ? ' Se recalculó 1 asistencia' : ` Se recalcularon ${n} asistencias`)
          + (n === 0 ? '' : '; si ya calculaste la planilla de esas fechas, vuelve a calcularla.'));
        this.descansosQuitados = h.descansosQuitados ?? [];
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudo guardar el horario');
        this.guardando = false;
      }
    });
  }

  private aplicar(h: HorarioEmpresa): void {
    this.dias = h.dias.map(d => ({ ...d, horasJornada: Number(d.horasJornada) }));
    this.personalizado = !!h.personalizado;
    this.vigenteDesde = h.vigenteDesde ?? null;
    this.vigenciaMinima = h.vigenciaMinima ?? null;
    this.versiones = h.versiones ?? [];
    this.hoy = h.hoy || this.hoy;
    this.rigeDesde = this.vigenciaMinima && this.vigenciaMinima > this.hoy ? this.vigenciaMinima : this.hoy;
    this.original = JSON.stringify(this.normalizar());
  }

  private mostrarExito(texto: string): void {
    this.exito = texto;
    setTimeout(() => this.exito = '', 8000);
  }

  private normalizar(): DiaHorario[] {
    return this.dias.map(d => ({
      diaSemana: d.diaSemana,
      horasJornada: Number(d.horasJornada),
      minutosRefrigerio: Number(d.minutosRefrigerio)
    }));
  }

  private mensaje(e: unknown, defecto: string): string {
    const err = e as HttpErrorResponse;
    if (err?.status === 0) return 'No se pudo conectar con el servidor';
    const m = err?.error?.message || err?.error?.mensaje;
    return typeof m === 'string' && m ? m : defecto;
  }
}

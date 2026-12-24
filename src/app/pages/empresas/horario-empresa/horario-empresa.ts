import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DiaHorario, HorarioService } from '../../../core/services/horario';

const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MAXIMO_SEMANAL = 48;

/**
 * Horario semanal de la empresa en "Mi empresa". Se guarda aparte de los datos
 * generales porque cambia el cálculo de horas extra de asistencia.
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

  constructor(private horarioService: HorarioService) { }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.horarioService.obtener().subscribe({
      next: (h) => {
        this.aplicar(h.dias, !!h.personalizado);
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
    this.error = '';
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

    if (this.superaMaximo && !confirm(
      `El horario suma ${this.totalSemanal} horas semanales y supera la jornada máxima de 48 horas.\n\n`
      + 'Las horas por encima de 48 deben pagarse como horas extra. ¿Guardar de todos modos?'
    )) {
      return;
    }

    this.guardando = true;
    this.descansosQuitados = [];
    this.horarioService.guardar(this.normalizar()).subscribe({
      next: (h) => {
        this.aplicar(h.dias, true);
        this.guardando = false;
        this.exito = 'Horario guardado. Las asistencias nuevas o editadas usarán este horario.';
        this.descansosQuitados = h.descansosQuitados ?? [];
        setTimeout(() => this.exito = '', 5000);
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudo guardar el horario');
        this.guardando = false;
      }
    });
  }

  private aplicar(dias: DiaHorario[], personalizado: boolean): void {
    this.dias = dias.map(d => ({ ...d, horasJornada: Number(d.horasJornada) }));
    this.personalizado = personalizado;
    this.original = JSON.stringify(this.normalizar());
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

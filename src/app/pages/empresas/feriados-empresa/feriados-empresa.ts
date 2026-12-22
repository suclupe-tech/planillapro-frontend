import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Feriado, FeriadoService } from '../../../core/services/feriado';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

/**
 * Feriados en "Mi empresa": los nacionales vienen cargados y la empresa agrega los suyos
 * (regionales o locales). Lo trabajado en un feriado se paga aparte, al 100 %.
 */
@Component({
  selector: 'app-feriados-empresa',
  standalone: false,
  templateUrl: './feriados-empresa.html',
  styleUrls: ['../horario-empresa/horario-empresa.scss', './feriados-empresa.scss'],
})
export class FeriadosEmpresaComponent implements OnInit {
  anio = new Date().getFullYear();
  readonly anios = [this.anio - 1, this.anio, this.anio + 1];
  feriados: Feriado[] = [];

  nuevo: Feriado = { fecha: '', nombre: '' };
  cargando = true;
  guardando = false;
  error = '';
  exito = '';

  constructor(private feriadoService: FeriadoService) { }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.feriadoService.listar(this.anio).subscribe({
      next: (lista) => {
        this.feriados = lista;
        this.cargando = false;
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudieron cargar los feriados');
        this.cargando = false;
      }
    });
  }

  cambiarAnio(anio: number): void {
    this.anio = Number(anio);
    this.cargar();
  }

  get propios(): number {
    return this.feriados.filter(f => !f.nacional).length;
  }

  /** "mar 08 dic" sin depender del idioma del navegador. */
  fecha(iso: string): string {
    const [a, m, d] = iso.split('-').map(Number);
    const dia = new Date(a, m - 1, d).getDay();
    return `${DIAS[dia]} ${String(d).padStart(2, '0')} ${MESES[m - 1]}`;
  }

  esDomingo(iso: string): boolean {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d).getDay() === 0;
  }

  agregar(): void {
    this.error = '';
    this.exito = '';
    const nombre = this.nuevo.nombre.trim();
    if (!this.nuevo.fecha) {
      this.error = 'Indica la fecha del feriado';
      return;
    }
    if (!nombre) {
      this.error = 'Indica el nombre del feriado';
      return;
    }

    this.guardando = true;
    this.feriadoService.crear({ fecha: this.nuevo.fecha, nombre }).subscribe({
      next: (f) => {
        this.guardando = false;
        this.nuevo = { fecha: '', nombre: '' };
        this.mostrarExito(`Feriado agregado: ${f.nombre}.`, f.asistenciasRecalculadas || 0, 'como feriado');
        const anio = Number(f.fecha.slice(0, 4));
        if (anio !== this.anio) {
          this.anio = anio;
        }
        this.cargar();
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudo agregar el feriado');
        this.guardando = false;
      }
    });
  }

  eliminar(f: Feriado): void {
    if (!f.id || !confirm(`¿Eliminar el feriado "${f.nombre}"?`)) {
      return;
    }
    this.error = '';
    this.exito = '';
    this.feriadoService.eliminar(f.id).subscribe({
      next: (r) => {
        this.mostrarExito(`Feriado eliminado: ${f.nombre}.`, r?.asistenciasRecalculadas || 0, 'como día normal');
        this.cargar();
      },
      error: (e) => this.error = this.mensaje(e, 'No se pudo eliminar el feriado')
    });
  }

  /** Avisa cuántas asistencias de esa fecha cambiaron: la planilla del mes puede necesitar recalcularse. */
  private mostrarExito(texto: string, recalculadas: number, como: string): void {
    if (recalculadas > 0) {
      texto += ` Se recalcularon ${recalculadas} ${recalculadas === 1 ? 'asistencia' : 'asistencias'} de esa fecha ${como};`
        + ' si la planilla del mes ya estaba calculada, vuelve a calcularla.';
    }
    this.exito = texto;
    setTimeout(() => { if (this.exito === texto) this.exito = ''; }, recalculadas > 0 ? 12000 : 5000);
  }

  private mensaje(e: unknown, defecto: string): string {
    const err = e as HttpErrorResponse;
    if (err?.status === 0) return 'No se pudo conectar con el servidor';
    const m = err?.error?.message || err?.error?.mensaje;
    return typeof m === 'string' && m ? m : defecto;
  }
}

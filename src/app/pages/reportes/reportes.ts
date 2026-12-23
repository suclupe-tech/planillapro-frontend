import { Component, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { PeriodoPlanilla, PlanillaService, ResumenTrabajador } from '../../core/services/planilla';
import { AuditoriaService, RegistroAuditoria } from '../../core/services/auditoria';

const DESCARGAS: Record<string, string> = {
  DESCARGAR_REPORTE_PLANILLA_PDF: 'Reporte general PDF',
  DESCARGAR_REPORTE_PLANILLA_EXCEL: 'Reporte general Excel',
  DESCARGAR_BOLETA_PDF: 'Boleta individual'
};

/** Descarga de reportes de un periodo real y el historial de descargas de la empresa. */
@Component({
  selector: 'app-reportes',
  standalone: false,
  templateUrl: './reportes.html',
  styleUrl: './reportes.scss',
})
export class Reportes implements OnInit {
  periodos: PeriodoPlanilla[] = [];
  periodoId: number | null = null;
  trabajadores: ResumenTrabajador[] = [];
  trabajadorId: number | null = null;
  historial: RegistroAuditoria[] = [];

  cargando = true;
  cargandoTrabajadores = false;
  descargando: string | null = null;
  error = '';

  constructor(private planillaService: PlanillaService, private auditoriaService: AuditoriaService) { }

  ngOnInit(): void {
    this.planillaService.listarPeriodos().subscribe({
      next: (periodos) => {
        this.periodos = [...periodos].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio) || b.id - a.id);
        this.cargando = false;
        if (this.periodos.length > 0) {
          this.periodoId = this.periodos[0].id;
          this.cargarTrabajadores();
        }
      },
      error: () => {
        this.cargando = false;
        this.error = 'No se pudieron cargar los periodos de planilla';
      }
    });
    this.cargarHistorial();
  }

  get periodo(): PeriodoPlanilla | undefined {
    return this.periodos.find(p => p.id === this.periodoId);
  }

  get trabajador(): ResumenTrabajador | undefined {
    return this.trabajadores.find(t => t.trabajadorId === this.trabajadorId);
  }

  cambiarPeriodo(): void {
    this.trabajadorId = null;
    this.cargarTrabajadores();
  }

  /** Solo se listan los trabajadores que ya tienen planilla calculada en el periodo. */
  private cargarTrabajadores(): void {
    if (!this.periodoId) {
      return;
    }
    this.cargandoTrabajadores = true;
    this.trabajadores = [];
    this.planillaService.resumen(this.periodoId).subscribe({
      next: (resumen) => {
        this.trabajadores = [...resumen.trabajadores].sort((a, b) =>
          `${a.trabajadorApellidos} ${a.trabajadorNombres}`.localeCompare(`${b.trabajadorApellidos} ${b.trabajadorNombres}`));
        this.cargandoTrabajadores = false;
      },
      error: () => this.cargandoTrabajadores = false
    });
  }

  private cargarHistorial(): void {
    this.auditoriaService.listarEmpresaActual().subscribe({
      next: (registros) => this.historial = registros.filter(r => r.accion in DESCARGAS).slice(0, 8),
      error: () => this.historial = []
    });
  }

  nombreDescarga(accion: string): string {
    return DESCARGAS[accion] || accion;
  }

  detalleDescarga(r: RegistroAuditoria): string {
    return r.accion === 'DESCARGAR_BOLETA_PDF' && r.trabajadorNombreCompleto
      ? `${r.trabajadorNombreCompleto} · ${r.periodoNombre ?? ''}`
      : r.periodoNombre ?? '';
  }

  descargarPdf(): void {
    const p = this.periodo;
    if (p) {
      this.guardar('pdf', this.planillaService.descargarReportePdf(p.id), `${this.slug(p.nombre)}.pdf`);
    }
  }

  descargarExcel(): void {
    const p = this.periodo;
    if (p) {
      this.guardar('excel', this.planillaService.descargarReporteExcel(p.id), `${this.slug(p.nombre)}.xlsx`);
    }
  }

  descargarBoleta(): void {
    const p = this.periodo;
    const t = this.trabajador;
    if (p && t) {
      this.guardar('boleta', this.planillaService.descargarBoletaPdf(p.id, t.trabajadorId),
        `boleta-${this.slug(p.nombre)}-${t.trabajadorDocumento}.pdf`);
    }
  }

  private guardar(tipo: string, descarga: Observable<Blob>, nombre: string): void {
    this.descargando = tipo;
    this.error = '';
    descarga.subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombre;
        enlace.click();
        URL.revokeObjectURL(url);
        this.descargando = null;
        this.cargarHistorial();
      },
      error: () => {
        this.descargando = null;
        this.error = 'No se pudo descargar el archivo. Revisa que la planilla del periodo esté calculada.';
      }
    });
  }

  private slug(texto: string): string {
    return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
}

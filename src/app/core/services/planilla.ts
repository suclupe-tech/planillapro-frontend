import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface PeriodoPlanilla {
  id: number;
  empresaId: number;
  empresaRazonSocial: string;
  nombre: string;
  tipo: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  /** Si cambió algo de sus fechas después de calcularla (asistencias, horario, feriados, vacaciones, datos de pago). */
  desactualizadaDesde?: string | null;
  cambiosPendientes?: number;
  ultimoCambio?: string | null;
}

/** Texto del aviso, o null si la planilla está al día. */
export function avisoDesactualizada(p: PeriodoPlanilla | null | undefined): string | null {
  const n = p?.cambiosPendientes ?? 0;
  if (!p || p.estado !== 'ABIERTO' || n <= 0) {
    return null;
  }
  return `Hubo ${n === 1 ? '1 cambio' : n + ' cambios'} después de calcular esta planilla`
    + (p.ultimoCambio ? ` (el último: ${p.ultimoCambio})` : '')
    + '. Vuelve a calcularla para que pague con los datos actuales; mientras tanto no se puede cerrar.';
}

export interface PeriodoPlanillaRequest {
  empresaId: number;
  nombre: string;
  tipo: string;
  fechaInicio: string;
  fechaFin: string;
}

/** Qué se exporta a PLAME en un mes (planillas pagadas en él). */
export interface ResumenPlame {
  periodo: string;
  archivoZip: string;
  archivos: string[];
  planillasIncluidas: string[];
  trabajadores: number;
  lineasRem: number;
  lineasJor: number;
  advertencias: string[];
}

export interface ResumenTrabajador {
  trabajadorId: number;
  trabajadorNombres: string;
  trabajadorApellidos: string;
  trabajadorDocumento: string;
  totalIngresos: number;
  totalDescuentos: number;
  netoPagar: number;
}

export interface ResumenPeriodo {
  periodoPlanillaId: number;
  periodoNombre: string;
  tipo: string;
  estado: string;
  totalIngresos: number;
  totalDescuentos: number;
  totalNetoPagar: number;
  cantidadTrabajadores: number;
  trabajadores: ResumenTrabajador[];
}

export interface LineaBoleta {
  conceptoCodigo: string;
  conceptoNombre: string;
  tipo: string;
  monto: number;
  observacion?: string;
}

export interface Boleta {
  empresaRazonSocial: string;
  empresaRuc: string;
  periodoNombre: string;
  periodoEstado: string;
  fechaEmision: string;
  trabajadorId: number;
  trabajadorNombres: string;
  trabajadorApellidos: string;
  trabajadorDocumento: string;
  cargo: string;
  area: string;
  ingresos: LineaBoleta[];
  descuentos: LineaBoleta[];
  aportesEmpleador: LineaBoleta[];
  totalIngresos: number;
  totalDescuentos: number;
  totalAportesEmpleador: number;
  netoPagar: number;
  trabajadorFechaIngreso?: string;
  trabajadorFechaCese?: string | null;
  motivoCese?: string | null;
  periodoPlanillaId?: number;
  periodoTipo?: string;
  sueldoBase?: number;
  sistemaPension?: string;
  afp?: string;
  tipoComisionAfp?: string;
  cuspp?: string;
  diasLaborados?: number | null;
  horasExtra?: number;
}

/** DIGITAL: una copia para correo/WhatsApp. DUPLICADO: original trabajador + copia empleador. */
export type FormatoBoleta = 'DIGITAL' | 'DUPLICADO';

/** Una línea de planilla (manual o calculada). */
export interface DetallePlanilla {
  id: number;
  periodoPlanillaId: number;
  trabajadorId: number;
  conceptoPlanillaId: number;
  conceptoCodigo: string;
  conceptoNombre: string;
  /** false = la calcula la planilla. */
  conceptoManual: boolean;
  tipo: 'INGRESO' | 'DESCUENTO' | 'APORTE_EMPLEADOR';
  monto: number;
  observacion: string | null;
}

export interface SolicitudDetalle {
  periodoPlanillaId: number;
  trabajadorId: number;
  conceptoPlanillaId: number;
  monto: number;
  observacion?: string;
}

/**
 * Habla con el backend para todo lo de planillas:
 * periodos (crear, listar, cerrar), cálculo, boletas y reportes.
 */
@Injectable({ providedIn: 'root' })
export class PlanillaService {
  private periodosUrl = `${environment.apiUrl}/periodos-planilla`;
  private detallesUrl = `${environment.apiUrl}/detalles-planilla`;
  private plameUrl = `${environment.apiUrl}/plame`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  // ----- Periodos -----

  listarPeriodos(): Observable<PeriodoPlanilla[]> {
    const empresaId = localStorage.getItem('empresaId');
    return this.http.get<PeriodoPlanilla[]>(`${this.periodosUrl}/empresa/${empresaId}`, {
      headers: this.getHeaders()
    });
  }

  crearPeriodo(request: PeriodoPlanillaRequest): Observable<PeriodoPlanilla> {
    return this.http.post<PeriodoPlanilla>(this.periodosUrl, request, {
      headers: this.getHeaders()
    });
  }

  cerrarPeriodo(id: number): Observable<PeriodoPlanilla> {
    return this.http.patch<PeriodoPlanilla>(`${this.periodosUrl}/${id}/cerrar`, {}, {
      headers: this.getHeaders()
    });
  }

  // ----- Cálculo y resultados -----

  /** Calcula la planilla de todos los trabajadores activos del periodo. */
  generar(periodoId: number): Observable<ResumenPeriodo> {
    return this.http.post<ResumenPeriodo>(`${this.detallesUrl}/periodo/${periodoId}/generar`, {}, {
      headers: this.getHeaders()
    });
  }

  resumen(periodoId: number): Observable<ResumenPeriodo> {
    return this.http.get<ResumenPeriodo>(`${this.detallesUrl}/periodo/${periodoId}/resumen`, {
      headers: this.getHeaders()
    });
  }

  // ----- Conceptos manuales (bonos, descuentos) -----

  detalles(periodoId: number, trabajadorId: number): Observable<DetallePlanilla[]> {
    return this.http.get<DetallePlanilla[]>(`${this.detallesUrl}/periodo/${periodoId}/trabajador/${trabajadorId}`, {
      headers: this.getHeaders()
    });
  }

  /** El backend recalcula AFP/ONP y EsSalud del trabajador después de cada cambio. */
  agregarDetalle(datos: SolicitudDetalle): Observable<DetallePlanilla> {
    return this.http.post<DetallePlanilla>(this.detallesUrl, datos, { headers: this.getHeaders() });
  }

  actualizarDetalle(id: number, datos: SolicitudDetalle): Observable<DetallePlanilla> {
    return this.http.put<DetallePlanilla>(`${this.detallesUrl}/${id}`, datos, { headers: this.getHeaders() });
  }

  eliminarDetalle(id: number): Observable<void> {
    return this.http.delete<void>(`${this.detallesUrl}/${id}`, { headers: this.getHeaders() });
  }

  boleta(periodoId: number, trabajadorId: number): Observable<Boleta> {
    return this.http.get<Boleta>(
      `${this.detallesUrl}/periodo/${periodoId}/trabajador/${trabajadorId}/boleta`,
      { headers: this.getHeaders() }
    );
  }

  // ----- Descargas (PDF / Excel) -----

  descargarBoletaPdf(periodoId: number, trabajadorId: number, formato: FormatoBoleta = 'DIGITAL'): Observable<Blob> {
    return this.descargar(
      `${this.detallesUrl}/periodo/${periodoId}/trabajador/${trabajadorId}/boleta/pdf?formato=${formato}`
    );
  }

  descargarReportePdf(periodoId: number): Observable<Blob> {
    return this.descargar(`${this.detallesUrl}/periodo/${periodoId}/reporte/pdf`);
  }

  descargarReporteExcel(periodoId: number): Observable<Blob> {
    return this.descargar(`${this.detallesUrl}/periodo/${periodoId}/reporte/excel`);
  }

  resumenPlame(periodoId: number): Observable<ResumenPlame> {
    return this.http.get<ResumenPlame>(`${this.plameUrl}/periodo/${periodoId}/resumen`, { headers: this.getHeaders() });
  }

  descargarPlame(periodoId: number): Observable<Blob> {
    return this.descargar(`${this.plameUrl}/periodo/${periodoId}/archivo`);
  }

  private descargar(url: string): Observable<Blob> {
    return this.http.get(url, { headers: this.getHeaders(), responseType: 'blob' });
  }
}

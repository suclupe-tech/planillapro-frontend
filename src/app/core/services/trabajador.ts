import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Boleta } from './planilla';

export interface PlanillaCerrada {
  periodoId: number;
  nombre: string;
  tipo: string;
  fechaFin: string | null;
}

export interface Trabajador {
  id: number;
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  numeroDocumento: string;
  cargo: string;
  area: string;
  sueldoBase: number;
  fechaIngreso: string;
  estado: string;
  /** Código en el reloj de asistencia (ZKBio Zlink: "ID de persona"). */
  codigoMarcacion: string | null;
  telefono: string;
  email: string;
  direccion: string;
  tipoContrato: string;
  regimenLaboral: string;
  sistemaPension: 'ONP' | 'AFP' | null;
  afp: string | null;
  tipoComisionAfp: 'FLUJO' | 'MIXTA' | null;
  cuspp: string | null;
  tieneAsignacionFamiliar: boolean | null;
  // Datos para el T-Registro de SUNAT
  fechaNacimiento: string | null;
  sexo: 'M' | 'F' | null;
  categoriaOcupacional: CategoriaOcupacional | null;
  /** D.S. 012-92-TR, art. 5: no cobra recargo por trabajar su descanso semanal. */
  excepcionDescanso: string | null;
  /** No comprendido en la jornada máxima: sin horas extra. */
  exclusionJornada: string | null;
  ocupacionCodigo: string | null;
  ocupacionNombre: string | null;
  situacionEducativa: string | null;
  modalidadContrato: string | null;
  discapacidad: boolean | null;
}

export type CategoriaOcupacional = 'EJECUTIVO' | 'EMPLEADO' | 'OBRERO';

/** Ocupación de la Tabla 30 de SUNAT. */
export interface OcupacionSunat {
  codigo: string;
  nombre: string;
}

export interface MovimientoTRegistro {
  documento: string;
  nombre: string;
  fecha: string;
  detalle: string | null;
}

export interface ResumenTRegistro {
  modo: 'MOVIMIENTOS' | 'ACTIVOS';
  anio: number | null;
  mes: number | null;
  altas: MovimientoTRegistro[];
  bajas: MovimientoTRegistro[];
  observaciones: string[];
  archivos: string[];
}

export type MotivoCese =
  'RENUNCIA' | 'TERMINO_CONTRATO' | 'MUTUO_DISENSO' | 'DESPIDO' | 'DESPIDO_ARBITRARIO' | 'JUBILACION' | 'FALLECIMIENTO' | 'OTRO';

export interface SolicitudLiquidacion {
  fechaCese: string;
  motivoCese: MotivoCese;
  diasVacacionesPendientes: number;
  /** Solo en despido arbitrario de un contrato a plazo fijo. */
  fechaFinContrato?: string;
}

export interface SaldoVacaciones {
  diasPorAnio: number;
  aniosCompletos: number;
  ganados: number;
  gozados: number;
  pendientes: number;
  vencidos: number;
  proximoVencimiento: string | null;
  truncos: number;
}

export interface RegistroVacacion {
  id: number;
  fechaInicio: string;
  fechaFin: string;
  dias: number;
  observacion: string | null;
}

/** Acuerdo escrito de acumulación de un año de servicio con el siguiente (DL 713, art. 18). */
export interface AcumulacionVacaciones {
  id: number;
  anioServicio: number;
  fechaAcuerdo: string;
  observacion: string | null;
  limiteNormal: string;
  limiteExtendido: string;
  estado: 'VIGENTE' | 'PENDIENTE' | 'SIN_EFECTO';
}

export interface VacacionesTrabajador {
  trabajadorId: number;
  fecha: string;
  saldo: SaldoVacaciones;
  registros: RegistroVacacion[];
  acumulaciones: AcumulacionVacaciones[];
}

export interface AlertaVacaciones {
  trabajadorId: number;
  pendientes: number;
  vencidos: number;
  proximoVencimiento: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class TrabajadorService {
  private apiUrl = `${environment.apiUrl}/trabajadores`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  obtenerTrabajadoresEmpresaActual(): Observable<Trabajador[]> {
    const empresaId = localStorage.getItem('empresaId');

    return this.http.get<Trabajador[]>(`${this.apiUrl}/empresa/${empresaId}`, {
      headers: this.getHeaders()
    });
  }

  crearTrabajador(request: any): Observable<Trabajador> {
    return this.http.post<Trabajador>(this.apiUrl, request, {
      headers: this.getHeaders()
    });
  }

  /** Planillas cerradas en las que ya se le pagó (de la más reciente a la más antigua). */
  planillasCerradas(id: number): Observable<PlanillaCerrada[]> {
    return this.http.get<PlanillaCerrada[]>(`${this.apiUrl}/${id}/planillas-cerradas`, {
      headers: this.getHeaders()
    });
  }

  buscarPorId(id: number): Observable<Trabajador> {
    return this.http.get<Trabajador>(`${this.apiUrl}/${id}`, {
      headers: this.getHeaders()
    });
  }

  actualizarTrabajador(id: number, request: any): Observable<Trabajador> {
    return this.http.put<Trabajador>(`${this.apiUrl}/${id}`, request, {
      headers: this.getHeaders()
    });
  }

  darDeBaja(id: number, fechaCese: string): Observable<Trabajador> {
    return this.http.patch<Trabajador>(
      `${this.apiUrl}/${id}/baja?fechaCese=${fechaCese}`,
      {},
      {
        headers: this.getHeaders()
      }
    );
  }

  /** Da de baja al trabajador y calcula su liquidación. Devuelve la liquidación como boleta. */
  liquidar(id: number, datos: SolicitudLiquidacion): Observable<Boleta> {
    return this.http.post<Boleta>(`${this.apiUrl}/${id}/liquidacion`, datos, {
      headers: this.getHeaders()
    });
  }

  /** Saldo de vacaciones a una fecha (hoy si no se indica) y los periodos registrados. */
  vacaciones(id: number, fecha?: string): Observable<VacacionesTrabajador> {
    const query = fecha ? `?fecha=${fecha}` : '';
    return this.http.get<VacacionesTrabajador>(`${this.apiUrl}/${id}/vacaciones${query}`, {
      headers: this.getHeaders()
    });
  }

  registrarVacacion(id: number, datos: { fechaInicio: string; fechaFin: string; observacion: string }): Observable<RegistroVacacion> {
    return this.http.post<RegistroVacacion>(`${this.apiUrl}/${id}/vacaciones`, datos, {
      headers: this.getHeaders()
    });
  }

  eliminarVacacion(id: number, vacacionId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/vacaciones/${vacacionId}`, {
      headers: this.getHeaders()
    });
  }

  registrarAcumulacion(id: number, datos: { anioServicio: number; fechaAcuerdo: string; observacion: string }): Observable<AcumulacionVacaciones> {
    return this.http.post<AcumulacionVacaciones>(`${this.apiUrl}/${id}/vacaciones/acumulaciones`, datos, {
      headers: this.getHeaders()
    });
  }

  eliminarAcumulacion(id: number, acumulacionId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/vacaciones/acumulaciones/${acumulacionId}`, {
      headers: this.getHeaders()
    });
  }

  alertasVacaciones(): Observable<AlertaVacaciones[]> {
    const empresaId = localStorage.getItem('empresaId');
    return this.http.get<AlertaVacaciones[]>(`${this.apiUrl}/empresa/${empresaId}/vacaciones/alertas`, {
      headers: this.getHeaders()
    });
  }

  reactivar(id: number): Observable<Trabajador> {
    return this.http.patch<Trabajador>(
      `${this.apiUrl}/${id}/reactivar`,
      {},
      {
        headers: this.getHeaders()
      }
    );
  }

  buscarOcupaciones(texto: string, categoria: string): Observable<OcupacionSunat[]> {
    const q = encodeURIComponent(texto);
    return this.http.get<OcupacionSunat[]>(`${environment.apiUrl}/ocupaciones?q=${q}&categoria=${categoria || ''}`, {
      headers: this.getHeaders()
    });
  }

  resumenTRegistro(modo: string, anio: number, mes: number): Observable<ResumenTRegistro> {
    return this.http.get<ResumenTRegistro>(`${environment.apiUrl}/t-registro/resumen?${this.queryTRegistro(modo, anio, mes)}`, {
      headers: this.getHeaders()
    });
  }

  descargarTRegistro(modo: string, anio: number, mes: number): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/t-registro/archivo?${this.queryTRegistro(modo, anio, mes)}`, {
      headers: this.getHeaders(),
      responseType: 'blob'
    });
  }

  private queryTRegistro(modo: string, anio: number, mes: number): string {
    return modo === 'ACTIVOS' ? 'modo=ACTIVOS' : `modo=MOVIMIENTOS&anio=${anio}&mes=${mes}`;
  }
}

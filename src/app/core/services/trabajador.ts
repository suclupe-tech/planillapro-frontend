import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Boleta } from './planilla';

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

export interface VacacionesTrabajador {
  trabajadorId: number;
  fecha: string;
  saldo: SaldoVacaciones;
  registros: RegistroVacacion[];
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
}
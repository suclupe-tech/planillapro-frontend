import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type EstadoAsistencia = 'ASISTIO' | 'TARDANZA' | 'FALTA' | 'PERMISO' | 'DESCANSO_MEDICO';

export interface Asistencia {
  id: number;
  empresaId: number;
  trabajadorId: number;
  trabajadorNombre: string;
  fecha: string;
  horaEntrada: string | null;
  horaSalida: string | null;
  horasTrabajadas: number;
  horasExtra: number;
  horasDescanso: number;
  estado: EstadoAsistencia;
  observacion: string | null;
  /** Día libre dado a cambio: las horas en descanso/feriado no llevan recargo. */
  fechaDescansoSustitutorio: string | null;
  /** Trabajador exceptuado (art. 5): esas horas en su descanso semanal no llevan recargo. */
  descansoExceptuado?: boolean;
  /** Fuera de la jornada máxima: sus horas extra no se pagan. */
  fueraJornadaMaxima?: boolean;
}

export interface AsistenciaRequest {
  empresaId: number;
  trabajadorId: number;
  fecha: string;
  horaEntrada: string | null;
  horaSalida: string | null;
  estado: EstadoAsistencia;
  observacion: string | null;
  fechaDescansoSustitutorio: string | null;
}

export type EstadoFilaZlink = 'NUEVA' | 'UNA_MARCA' | 'YA_REGISTRADA' | 'SIN_TRABAJADOR' | 'ERROR';

export interface FilaZlink {
  fila: number;
  codigo: string;
  nombreArchivo: string;
  trabajadorId: number | null;
  trabajador: string | null;
  fecha: string | null;
  entrada: string | null;
  salida: string | null;
  horasTrabajadas: number | null;
  horasExtra: number | null;
  horasDescanso: number | null;
  estado: EstadoFilaZlink;
  detalle: string | null;
}

export interface ImportacionZlink {
  total: number;
  nuevas: number;
  unaMarca: number;
  yaRegistradas: number;
  sinTrabajador: number;
  errores: number;
  guardadas: number;
  horasExtra: number;
  horasDescanso: number;
  filas: FilaZlink[];
}

@Injectable({ providedIn: 'root' })
export class AsistenciaService {
  private apiUrl = `${environment.apiUrl}/asistencias`;

  constructor(private http: HttpClient) { }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  private get empresaId(): string {
    return localStorage.getItem('empresaId') || '';
  }

  listar(fechaDesde: string, fechaHasta: string): Observable<Asistencia[]> {
    const params = new HttpParams().set('fechaDesde', fechaDesde).set('fechaHasta', fechaHasta);
    return this.http.get<Asistencia[]>(`${this.apiUrl}/empresa/${this.empresaId}/fechas`,
      { headers: this.headers(), params });
  }

  crear(request: AsistenciaRequest): Observable<Asistencia> {
    return this.http.post<Asistencia>(this.apiUrl, request, { headers: this.headers() });
  }

  actualizar(id: number, request: AsistenciaRequest): Observable<Asistencia> {
    return this.http.put<Asistencia>(`${this.apiUrl}/${id}`, request, { headers: this.headers() });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, { headers: this.headers() });
  }

  /** Lee el Excel de Zlink sin guardar nada. */
  vistaPreviaZlink(archivo: File): Observable<ImportacionZlink> {
    return this.http.post<ImportacionZlink>(`${this.apiUrl}/importar-zlink/vista-previa`,
      this.formulario(archivo), { headers: this.headers(), params: { empresaId: this.empresaId } });
  }

  /** Guarda las filas nuevas (y las de una sola marca) del Excel de Zlink. */
  importarZlink(archivo: File): Observable<ImportacionZlink> {
    return this.http.post<ImportacionZlink>(`${this.apiUrl}/importar-zlink`,
      this.formulario(archivo), { headers: this.headers(), params: { empresaId: this.empresaId } });
  }

  private formulario(archivo: File): FormData {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return datos;
  }
}

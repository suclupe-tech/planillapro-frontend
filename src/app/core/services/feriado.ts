import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** nacional = true: calendario oficial, no se puede borrar. */
export interface Feriado {
  id?: number;
  fecha: string;
  nombre: string;
  nacional?: boolean;
  /** Solo al agregar: asistencias de esa fecha que se recalcularon. */
  asistenciasRecalculadas?: number | null;
}

/** Feriados nacionales y propios de la empresa: el trabajo en esas fechas se paga al 100 %. */
@Injectable({ providedIn: 'root' })
export class FeriadoService {
  constructor(private http: HttpClient) { }

  private get url(): string {
    return `${environment.apiUrl}/empresas/${localStorage.getItem('empresaId')}/feriados`;
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  listar(anio: number): Observable<Feriado[]> {
    return this.http.get<Feriado[]>(`${this.url}?anio=${anio}`, { headers: this.headers() });
  }

  crear(feriado: Feriado): Observable<Feriado> {
    return this.http.post<Feriado>(this.url, feriado, { headers: this.headers() });
  }

  eliminar(id: number): Observable<{ asistenciasRecalculadas: number }> {
    return this.http.delete<{ asistenciasRecalculadas: number }>(`${this.url}/${id}`, { headers: this.headers() });
  }
}

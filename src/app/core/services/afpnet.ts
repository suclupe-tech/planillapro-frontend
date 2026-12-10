import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AportesPorAfp {
  afp: string;
  afiliados: number;
  remuneracionAsegurable: number;
  aporteObligatorio: number;
  primaSeguro: number;
  comision: number;
  total: number;
}

/** Qué se declara en AFPnet en un mes. */
export interface ResumenAfpnet {
  periodo: string;
  archivo: string;
  planillasIncluidas: string[];
  afiliados: number;
  porAfp: AportesPorAfp[];
  totalAportes: number;
  advertencias: string[];
}

/** Declaración mensual de aportes a las AFP (archivo de carga de AFPnet). */
@Injectable({
  providedIn: 'root'
})
export class AfpnetService {
  private apiUrl = `${environment.apiUrl}/afpnet`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  resumen(periodoId: number): Observable<ResumenAfpnet> {
    return this.http.get<ResumenAfpnet>(`${this.apiUrl}/periodo/${periodoId}/resumen`, { headers: this.getHeaders() });
  }

  descargar(periodoId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/periodo/${periodoId}/archivo`, {
      headers: this.getHeaders(),
      responseType: 'blob'
    });
  }
}

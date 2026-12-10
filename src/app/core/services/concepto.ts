import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type TipoConcepto = 'INGRESO' | 'DESCUENTO' | 'APORTE_EMPLEADOR';

export interface Concepto {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  tipo: TipoConcepto;
  esRemunerativo: boolean;
  afectaAfpOnp: boolean;
  afectaEssalud: boolean;
  esVariable: boolean;
  afectaQuinta: boolean;
  codigoPlame: string | null;
  /** null = concepto del sistema. */
  empresaId: number | null;
  editable: boolean;
  /** false = lo calcula la planilla automáticamente. */
  manual: boolean;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface SolicitudConcepto {
  nombre: string;
  descripcion: string;
  tipo: 'INGRESO' | 'DESCUENTO';
  esRemunerativo: boolean;
  esVariable: boolean;
  afectaQuinta: boolean;
  codigoPlame: string;
}

@Injectable({ providedIn: 'root' })
export class ConceptoService {
  private apiUrl = `${environment.apiUrl}/conceptos-planilla`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  private get empresaId(): string | null {
    return localStorage.getItem('empresaId');
  }

  /** Conceptos del sistema + los de la empresa. */
  listar(): Observable<Concepto[]> {
    return this.http.get<Concepto[]>(`${this.apiUrl}/empresa/${this.empresaId}`, { headers: this.getHeaders() });
  }

  crear(datos: SolicitudConcepto): Observable<Concepto> {
    return this.http.post<Concepto>(`${this.apiUrl}/empresa/${this.empresaId}`, datos, { headers: this.getHeaders() });
  }

  actualizar(id: number, datos: SolicitudConcepto): Observable<Concepto> {
    return this.http.put<Concepto>(`${this.apiUrl}/${id}`, datos, { headers: this.getHeaders() });
  }

  cambiarEstado(id: number, activo: boolean): Observable<Concepto> {
    return this.http.patch<Concepto>(`${this.apiUrl}/${id}/estado?activo=${activo}`, {}, { headers: this.getHeaders() });
  }
}

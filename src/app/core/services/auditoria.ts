import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Una acción registrada en la auditoría de planillas (quién hizo qué y cuándo). */
export interface RegistroAuditoria {
  id: number;
  usuarioId: number;
  usuarioNombreCompleto: string;
  usuarioEmail: string;
  periodoPlanillaId: number | null;
  periodoNombre: string | null;
  trabajadorId: number | null;
  trabajadorNombreCompleto: string | null;
  trabajadorDocumento: string | null;
  accion: string;
  descripcion: string;
  fechaHora: string;
}

export type CategoriaAuditoria = 'calculo' | 'manual' | 'descarga' | 'trabajadores' | 'asistencia' | 'accesos';

export interface FiltroAuditoria {
  categoria?: CategoriaAuditoria | null;
  usuarioId?: number | null;
  periodoId?: number | null;
  q?: string | null;
  desde?: string | null;
  hasta?: string | null;
}

export interface PaginaAuditoria {
  contenido: RegistroAuditoria[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  hayMas: boolean;
}

export interface OpcionAuditoria {
  id: number;
  nombre: string;
}

export interface OpcionesAuditoria {
  total: number;
  porCategoria: Record<CategoriaAuditoria, number>;
  usuarios: OpcionAuditoria[];
  periodos: OpcionAuditoria[];
}

@Injectable({ providedIn: 'root' })
export class AuditoriaService {
  private apiUrl = `${environment.apiUrl}/auditoria-planilla`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  /** Una página de la auditoría de la empresa, filtrada en el servidor (del más reciente al más antiguo). */
  pagina(filtro: FiltroAuditoria, pagina = 0, tamano = 40): Observable<PaginaAuditoria> {
    const params = this.params(filtro).set('pagina', pagina).set('tamano', tamano);
    return this.http.get<PaginaAuditoria>(`${this.apiUrl}/empresa-actual/pagina`, { headers: this.getHeaders(), params });
  }

  /** Totales por categoría y opciones de los filtros. */
  opciones(): Observable<OpcionesAuditoria> {
    return this.http.get<OpcionesAuditoria>(`${this.apiUrl}/empresa-actual/opciones`, { headers: this.getHeaders() });
  }

  /** Todo lo filtrado en CSV, generado en el servidor. */
  csv(filtro: FiltroAuditoria): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/empresa-actual/csv`, {
      headers: this.getHeaders(), params: this.params(filtro), responseType: 'blob'
    });
  }

  private params(filtro: FiltroAuditoria): HttpParams {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(filtro)) {
      if (valor !== null && valor !== undefined && String(valor).trim() !== '') {
        params = params.set(clave, String(valor).trim());
      }
    }
    return params;
  }
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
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

@Injectable({ providedIn: 'root' })
export class AuditoriaService {
  private apiUrl = `${environment.apiUrl}/auditoria-planilla`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  /** Registros de la empresa del usuario, del más reciente al más antiguo. */
  listarEmpresaActual(): Observable<RegistroAuditoria[]> {
    return this.http.get<RegistroAuditoria[]>(`${this.apiUrl}/empresa-actual`, { headers: this.getHeaders() });
  }
}

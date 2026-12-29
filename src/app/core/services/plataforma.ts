import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RegimenLaboral } from './empresa';
import { EstadoSuscripcion } from './suscripcion';

export interface EmpresaCliente {
  id: number;
  ruc: string;
  razonSocial: string;
  nombreComercial: string | null;
  regimenLaboral: RegimenLaboral;
  estado: 'ACTIVA' | 'SUSPENDIDA';
  createdAt: string;
  trabajadoresActivos: number;
  usuarios: number;
  administradorEmail: string | null;
  /** No se puede suspender desde el panel (la empresa de la demo). */
  protegida: boolean;
  /** Último día pagado (yyyy-MM-dd); null = sin control de pago. */
  pagadoHasta: string | null;
  estadoSuscripcion: EstadoSuscripcion;
}

export interface ResumenPlataforma {
  empresas: EmpresaCliente[];
  /** Tope de empresas clientes del entorno; null si no hay tope. */
  maxEmpresas: number | null;
}

export interface AltaEmpresa {
  ruc: string;
  razonSocial: string;
  nombreComercial: string;
  regimenLaboral: RegimenLaboral;
  adminNombres: string;
  adminApellidos: string;
  adminEmail: string;
  adminPassword: string;
}

/** Panel del operador del SaaS (solo SUPER_ADMIN). */
@Injectable({ providedIn: 'root' })
export class PlataformaService {
  private apiUrl = `${environment.apiUrl}/plataforma/empresas`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  listar(): Observable<ResumenPlataforma> {
    return this.http.get<ResumenPlataforma>(this.apiUrl, { headers: this.getHeaders() });
  }

  crear(datos: AltaEmpresa): Observable<EmpresaCliente> {
    return this.http.post<EmpresaCliente>(this.apiUrl, datos, { headers: this.getHeaders() });
  }

  /** Registra un pago: la empresa queda pagada hasta esa fecha (null = sin control de pago). */
  registrarPago(id: number, pagadoHasta: string | null): Observable<EmpresaCliente> {
    return this.http.patch<EmpresaCliente>(`${this.apiUrl}/${id}/pago`, { pagadoHasta }, { headers: this.getHeaders() });
  }

  cambiarEstado(id: number, estado: 'ACTIVA' | 'SUSPENDIDA'): Observable<EmpresaCliente> {
    return this.http.patch<EmpresaCliente>(`${this.apiUrl}/${id}/estado`, { estado }, { headers: this.getHeaders() });
  }
}

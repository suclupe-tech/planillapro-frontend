import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export type RegimenLaboral = 'GENERAL' | 'PEQUENA_EMPRESA' | 'MICRO_EMPRESA';

export interface Empresa {
  id: number;
  ruc: string;
  razonSocial: string;
  nombreComercial: string | null;
  direccion: string | null;
  telefono: string | null;
  email: string | null;
  regimenLaboral: RegimenLaboral;
  representanteLegal: string | null;
  representanteTipoDocumento: string | null;
  representanteNumeroDocumento: string | null;
  logo: string | null;
  estado: string;
}

export type EmpresaRequest = Omit<Empresa, 'id' | 'estado'>;

/**
 * Datos de la empresa del usuario. Guarda la empresa actual en memoria
 * para que el menú lateral (nombre y logo) se actualice al guardar.
 */
@Injectable({ providedIn: 'root' })
export class EmpresaService {
  private apiUrl = `${environment.apiUrl}/empresas`;
  private empresaActualSubject = new BehaviorSubject<Empresa | null>(null);

  /** Empresa del usuario logueado (null mientras carga o si no tiene permiso). */
  readonly empresaActual$ = this.empresaActualSubject.asObservable();

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  private get empresaId(): string | null {
    return localStorage.getItem('empresaId');
  }

  obtenerEmpresaActual(): Observable<Empresa> {
    return this.http.get<Empresa>(`${this.apiUrl}/${this.empresaId}`, {
      headers: this.getHeaders()
    }).pipe(tap(empresa => this.publicar(empresa)));
  }

  actualizarEmpresaActual(request: EmpresaRequest): Observable<Empresa> {
    return this.http.put<Empresa>(`${this.apiUrl}/${this.empresaId}`, request, {
      headers: this.getHeaders()
    }).pipe(tap(empresa => this.publicar(empresa)));
  }

  private publicar(empresa: Empresa): void {
    // El menú lateral lee el nombre desde aquí al recargar la página.
    try {
      localStorage.setItem('empresaRazonSocial', empresa.razonSocial);
    } catch {
      // Sin almacenamiento: el nombre se verá actualizado solo en esta sesión.
    }
    this.empresaActualSubject.next(empresa);
  }
}

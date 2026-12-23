import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Usuario {
  id: number;
  empresaId: number;
  rolId: number;
  rolNombre: string;
  nombres: string;
  apellidos: string;
  email: string;
  estado: 'ACTIVO' | 'INACTIVO';
  createdAt: string;
}

export interface Rol {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface NuevoUsuario {
  empresaId: number;
  rolId: number;
  nombres: string;
  apellidos: string;
  email: string;
  password: string;
}

export interface CambiosUsuario {
  rolId: number;
  nombres: string;
  apellidos: string;
}

/** Usuarios de la empresa: solo el ADMIN_EMPRESA los administra. */
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private apiUrl = `${environment.apiUrl}/usuarios`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.apiUrl, { headers: this.getHeaders() });
  }

  roles(): Observable<Rol[]> {
    return this.http.get<Rol[]>(`${environment.apiUrl}/roles`, { headers: this.getHeaders() });
  }

  crear(datos: NuevoUsuario): Observable<Usuario> {
    return this.http.post<Usuario>(this.apiUrl, datos, { headers: this.getHeaders() });
  }

  actualizar(id: number, datos: CambiosUsuario): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}/${id}`, datos, { headers: this.getHeaders() });
  }

  cambiarEstado(id: number, estado: 'ACTIVO' | 'INACTIVO'): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.apiUrl}/${id}/estado`, { estado }, { headers: this.getHeaders() });
  }

  restablecerPassword(id: number, password: string): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}/${id}/password`, { password }, { headers: this.getHeaders() });
  }
}

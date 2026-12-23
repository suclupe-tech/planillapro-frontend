import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  usuarioId: number;
  empresaId: number;
  empresaRazonSocial: string;
  rolId: number;
  rolNombre: string;
  nombres: string;
  apellidos: string;
  email: string;
  token: string;
  /** La contraseña la asignó otra persona: debe cambiarla antes de usar el sistema. */
  debeCambiarPassword: boolean;
}

export interface PasswordCambiada {
  token: string;
  mensaje: string;
}

@Injectable({
  providedIn: 'root'
})
export class Auth {
  private apiUrl = `${environment.apiUrl}/auth`;

  constructor(private http: HttpClient) { }

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, request);
  }

  guardarSesion(response: LoginResponse): void {
  localStorage.setItem('token', response.token);
  localStorage.setItem('usuarioId', response.usuarioId.toString());
  localStorage.setItem('empresaId', response.empresaId.toString());
  localStorage.setItem('empresaRazonSocial', response.empresaRazonSocial);
  localStorage.setItem('rolNombre', response.rolNombre);
  localStorage.setItem('nombres', response.nombres);
  localStorage.setItem('apellidos', response.apellidos);
  localStorage.setItem('email', response.email);
  if (response.debeCambiarPassword) {
    localStorage.setItem('debeCambiarPassword', '1');
  } else {
    localStorage.removeItem('debeCambiarPassword');
  }
}

  debeCambiarPassword(): boolean {
    return localStorage.getItem('debeCambiarPassword') === '1';
  }

  /** Cambia la contraseña propia. El servidor devuelve un token nuevo: los anteriores dejan de servir. */
  cambiarPassword(passwordActual: string, passwordNueva: string): Observable<PasswordCambiada> {
    return this.http.put<PasswordCambiada>(`${environment.apiUrl}/cuenta/password`,
      { passwordActual, passwordNueva },
      { headers: new HttpHeaders({ Authorization: `Bearer ${this.obtenerToken() || ''}` }) });
  }

  /** Tras el cambio: se usa el token nuevo y se quita la obligación de cambiarla. */
  passwordActualizada(token: string): void {
    localStorage.setItem('token', token);
    localStorage.removeItem('debeCambiarPassword');
  }

  obtenerToken(): string | null {
    return localStorage.getItem('token');
  }

  estaAutenticado(): boolean {
    return this.obtenerToken() !== null;
  }

  cerrarSesion(): void {
    localStorage.clear();
  }
}
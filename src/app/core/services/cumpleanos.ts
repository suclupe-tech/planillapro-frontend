import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Cumpleanos {
  trabajadorId: number;
  nombres: string;
  apellidos: string;
  area: string;
  cargo: string;
  /** Fecha del próximo cumpleaños (yyyy-MM-dd), calculada en hora de Perú. */
  fecha: string;
  /** 0 = hoy. */
  diasFaltantes: number;
  edad: number;
}

/** Roles que ven los cumpleaños; el backend aplica la misma regla. */
export const ROLES_CUMPLEANOS = ['ADMIN_EMPRESA', 'RRHH'];

@Injectable({ providedIn: 'root' })
export class CumpleanosService {
  private apiUrl = `${environment.apiUrl}/cumpleanos`;

  constructor(private http: HttpClient) { }

  proximos(dias = 7): Observable<Cumpleanos[]> {
    const headers = new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
    return this.http.get<Cumpleanos[]>(this.apiUrl, { headers, params: { dias } });
  }
}

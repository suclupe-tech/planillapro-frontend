import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface DashboardResumen {
  totalPlanillas: number;
  planillasAbiertas: number;
  planillasCerradas: number;
  totalNetoPagar: number;
}

export interface UltimaPlanilla {
  id: number;
  nombre: string;
  tipo: string;
  estado: string;
  fechaInicio: string;
  fechaFin: string;
}

export interface TotalMensualPlanilla {
  anio: number;
  mes: number;
  nombreMes: string;
  totalIngresos: number;
  totalDescuentos: number;
  totalNetoPagar: number;
  netoMensual: number;
  netoGratificacion: number;
  netoCts: number;
  netoOtros: number;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private apiUrl = `${environment.apiUrl}/dashboard/planillas`;

  constructor(private http: HttpClient) { }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  obtenerResumen(): Observable<DashboardResumen> {
    return this.http.get<DashboardResumen>(this.apiUrl, {
      headers: this.getHeaders()
    });
  }

  obtenerUltimasPlanillas(): Observable<UltimaPlanilla[]> {
    return this.http.get<UltimaPlanilla[]>(`${this.apiUrl}/ultimas`, {
      headers: this.getHeaders()
    });
  }

  obtenerTotalesMensuales(): Observable<TotalMensualPlanilla[]> {
    return this.http.get<TotalMensualPlanilla[]>(`${this.apiUrl}/totales-mensuales`, {
      headers: this.getHeaders()
    });
  }
}
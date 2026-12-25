import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Un día del horario (1 = lunes ... 7 = domingo). Jornada 0 = descanso. */
export interface DiaHorario {
  diaSemana: number;
  horasJornada: number;
  minutosRefrigerio: number;
}

export interface HorarioEmpresa {
  dias: DiaHorario[];
  horasSemanales?: number;
  personalizado?: boolean;
  advertencia?: string | null;
  /** Al guardar: días libres a cambio que ahora caen en descanso y se quitaron. */
  descansosQuitados?: string[];
}

/** Horario semanal de la empresa: define desde cuándo se cuentan horas extra. */
@Injectable({ providedIn: 'root' })
export class HorarioService {
  constructor(private http: HttpClient) { }

  private get url(): string {
    return `${environment.apiUrl}/empresas/${localStorage.getItem('empresaId')}/horario`;
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
  }

  obtener(): Observable<HorarioEmpresa> {
    return this.http.get<HorarioEmpresa>(this.url, { headers: this.headers() });
  }

  guardar(dias: DiaHorario[]): Observable<HorarioEmpresa> {
    return this.http.put<HorarioEmpresa>(this.url, { dias }, { headers: this.headers() });
  }
}

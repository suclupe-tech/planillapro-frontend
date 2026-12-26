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

/** Una versión del historial del horario. Fechas "aaaa-mm-dd"; vigenteDesde null = desde el inicio. */
export interface VersionHorario {
  vigenteDesde: string | null;
  vigenteHasta: string | null;
  estado: 'ANTERIOR' | 'VIGENTE' | 'PROGRAMADO';
  porDefecto: boolean;
  horasSemanales: number;
  dias: DiaHorario[];
}

export interface HorarioEmpresa {
  dias: DiaHorario[];
  horasSemanales?: number;
  personalizado?: boolean;
  advertencia?: string | null;
  /** Al guardar: días libres a cambio que ahora caen en descanso y se quitaron. */
  descansosQuitados?: string[];
  /** Desde cuándo rige el horario de hoy (null = desde el inicio). */
  vigenteDesde?: string | null;
  /** Primer día desde el que puede regir un cambio: el siguiente a la última planilla cerrada (null = sin límite). */
  vigenciaMinima?: string | null;
  versiones?: VersionHorario[];
  /** Fecha de hoy en Perú según el servidor ("aaaa-mm-dd"). */
  hoy?: string | null;
  /** Al guardar: asistencias cuyas horas cambiaron. */
  asistenciasRecalculadas?: number | null;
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

  /** vigenteDesde null: desde hoy (o, si es el primer horario, desde lo más antiguo posible). */
  guardar(dias: DiaHorario[], vigenteDesde: string | null): Observable<HorarioEmpresa> {
    return this.http.put<HorarioEmpresa>(this.url, { dias, vigenteDesde }, { headers: this.headers() });
  }

  cancelarProgramado(vigenteDesde: string): Observable<HorarioEmpresa> {
    return this.http.delete<HorarioEmpresa>(`${this.url}/versiones/${vigenteDesde}`, { headers: this.headers() });
  }
}

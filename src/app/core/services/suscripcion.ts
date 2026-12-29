import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type EstadoSuscripcion = 'SIN_CONTROL' | 'AL_DIA' | 'POR_VENCER' | 'EN_GRACIA' | 'SOLO_LECTURA';

export interface Suscripcion {
  estado: EstadoSuscripcion;
  /** Último día pagado (yyyy-MM-dd); null si la empresa no tiene control de pago. */
  pagadoHasta: string | null;
  /** Días hasta el vencimiento; negativo si ya venció. */
  diasRestantes: number | null;
  soloLecturaDesde: string | null;
  /** Aviso para el usuario; null si no hay nada que avisar. */
  mensaje: string | null;
}

/** Estado de pago de la empresa del usuario. Lo usa el aviso de vencimiento del layout. */
@Injectable({ providedIn: 'root' })
export class SuscripcionService {
  private apiUrl = `${environment.apiUrl}/suscripcion`;
  private actual = new BehaviorSubject<Suscripcion | null>(null);

  /** Último estado conocido (null mientras no se haya cargado). */
  readonly estado$: Observable<Suscripcion | null> = this.actual.asObservable();

  constructor(private http: HttpClient) { }

  cargar(): void {
    const headers = new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('token') || ''}` });
    this.http.get<Suscripcion>(this.apiUrl, { headers }).subscribe({
      next: (s) => this.actual.next(s),
      // Si falla, no se muestra aviso: el backend sigue aplicando el corte igual.
      error: () => { }
    });
  }
}

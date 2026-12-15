import { Component, ElementRef, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Cumpleanos, CumpleanosService, ROLES_CUMPLEANOS } from '../../../core/services/cumpleanos';

const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

/**
 * Campana de cumpleaños de la cabecera (solo ADMIN_EMPRESA y RRHH):
 * lista los de hoy y los próximos 7 días, y avisa una vez al día si alguien cumple hoy.
 */
@Component({
  selector: 'app-campana-cumpleanos',
  standalone: false,
  templateUrl: './campana-cumpleanos.html',
  styleUrl: './campana-cumpleanos.scss'
})
export class CampanaCumpleanos implements OnInit, OnDestroy {
  readonly visible = ROLES_CUMPLEANOS.includes(localStorage.getItem('rolNombre') || '');

  cumpleanos: Cumpleanos[] = [];
  abierto = false;
  avisoVisible = false;
  private cierreAviso?: ReturnType<typeof setTimeout>;

  constructor(private service: CumpleanosService, private elemento: ElementRef<HTMLElement>) { }

  get deHoy(): Cumpleanos[] {
    return this.cumpleanos.filter(c => c.diasFaltantes === 0);
  }

  ngOnInit(): void {
    if (!this.visible) return;
    this.service.proximos(7).subscribe({
      next: (lista) => {
        this.cumpleanos = lista;
        this.avisarSiCorresponde();
      },
      // Sin cumpleaños no se rompe la cabecera: la campana queda vacía.
      error: () => this.cumpleanos = []
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.cierreAviso);
  }

  alternar(): void {
    this.abierto = !this.abierto;
    if (this.abierto) this.cerrarAviso();
  }

  cerrarAviso(): void {
    this.avisoVisible = false;
    clearTimeout(this.cierreAviso);
  }

  nombreCompleto(c: Cumpleanos): string {
    return `${c.nombres} ${c.apellidos}`.trim();
  }

  cuando(c: Cumpleanos): string {
    if (c.diasFaltantes === 0) return 'Hoy';
    if (c.diasFaltantes === 1) return 'Mañana';
    const [anio, mes, dia] = c.fecha.split('-').map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    return `${DIAS_SEMANA[fecha.getDay()]} ${dia} ${MESES[mes - 1]} · en ${c.diasFaltantes} días`;
  }

  @HostListener('document:click', ['$event'])
  clicFuera(evento: MouseEvent): void {
    if (this.abierto && !this.elemento.nativeElement.contains(evento.target as Node)) {
      this.abierto = false;
    }
  }

  @HostListener('document:keydown.escape')
  escape(): void {
    this.abierto = false;
  }

  /** Una vez por día y por usuario, solo si alguien cumple hoy. */
  private avisarSiCorresponde(): void {
    const hoy = this.deHoy;
    if (hoy.length === 0) return;

    const clave = `cumpleanosAvisado:${localStorage.getItem('usuarioId') || ''}`;
    try {
      if (localStorage.getItem(clave) === hoy[0].fecha) return;
      localStorage.setItem(clave, hoy[0].fecha);
    } catch {
      // Sin almacenamiento igual se muestra el aviso.
    }

    this.avisoVisible = true;
    this.cierreAviso = setTimeout(() => this.avisoVisible = false, 12000);
  }
}

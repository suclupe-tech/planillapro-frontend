import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { Subscription } from 'rxjs';
import { EmpresaService } from '../../core/services/empresa';
import { MENU, OpcionMenu, rolActual } from '../../core/permisos';

@Component({
  selector: 'app-sidebar',
  standalone: false,
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss'
})
export class Sidebar implements OnInit, OnDestroy {
  @Input() abierto = false;
  @Output() cerrar = new EventEmitter<void>();

  readonly menu: OpcionMenu[] = MENU.filter(o => o.roles.includes(rolActual()));
  companyLogoUrl = '';
  private nombreEmpresa = '';
  private suscripcion?: Subscription;

  constructor(private empresaService: EmpresaService) { }

  ngOnInit(): void {
    // Se actualiza solo cuando se guardan cambios en "Mi empresa".
    this.suscripcion = this.empresaService.empresaActual$.subscribe(empresa => {
      if (empresa) {
        this.companyLogoUrl = empresa.logo || '';
        this.nombreEmpresa = empresa.razonSocial;
      }
    });

    // Solo los administradores pueden consultar la empresa; para otros roles quedan las iniciales.
    const rol = localStorage.getItem('rolNombre') || '';
    if (['SUPER_ADMIN', 'ADMIN_EMPRESA'].includes(rol)) {
      this.empresaService.obtenerEmpresaActual().subscribe({ error: () => { } });
    }
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  get companyName(): string {
    return this.nombreEmpresa || localStorage.getItem('empresaRazonSocial') || 'PlanillaPro';
  }

  get companyInitials(): string {
    return this.companyName
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }
}

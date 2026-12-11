import { Component, EventEmitter, Output } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { ThemeService } from '../../core/services/theme';

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.html',
  styleUrl: './header.scss'
})
export class Header {
  @Output() abrirMenu = new EventEmitter<void>();

  nombres = localStorage.getItem('nombres') || '';
  apellidos = localStorage.getItem('apellidos') || '';
  rolNombre = localStorage.getItem('rolNombre') || '';

  constructor(
    private authService: Auth,
    private router: Router,
    public theme: ThemeService
  ) { }

  get usuarioNombreCompleto(): string {
    return `${this.nombres} ${this.apellidos}`.trim() || 'Usuario';
  }

  cerrarSesion(): void {
    this.authService.cerrarSesion();
    this.router.navigate(['/login']);
  }
}
import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { inicioDelRol } from '../../core/permisos';

interface Regla {
  texto: string;
  cumple: boolean;
}

const MINIMO = 10;
const MAXIMO_BYTES = 72;

/** Minúsculas y sin tildes, igual que PoliticaPassword en el servidor. */
function simplificar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Component({
  selector: 'app-cambiar-password',
  standalone: false,
  templateUrl: './cambiar-password.html',
  styleUrl: './cambiar-password.scss',
})
export class CambiarPassword {
  readonly obligatorio: boolean;
  readonly nombre = localStorage.getItem('nombres') || '';
  readonly email = localStorage.getItem('email') || '';
  private readonly datosPersonales: string[];

  actual = '';
  nueva = '';
  confirmacion = '';
  mostrar = false;

  guardando = false;
  error = '';
  exito = '';

  constructor(private auth: Auth, private router: Router) {
    this.obligatorio = auth.debeCambiarPassword();
    const base = [this.email.split('@')[0], localStorage.getItem('nombres') || '', localStorage.getItem('apellidos') || ''];
    this.datosPersonales = base
      .flatMap(d => simplificar(d).split(/[^\p{L}\p{N}]+/u))
      .filter(p => p.length >= 4);
  }

  /** Guía en vivo. El servidor vuelve a validar todo: esto solo ayuda a acertar a la primera. */
  get reglas(): Regla[] {
    const n = this.nueva;
    const simple = simplificar(n).replace(/\s+/g, '');
    return [
      { texto: `Al menos ${MINIMO} caracteres`, cumple: [...n].length >= MINIMO },
      { texto: 'Letras y números', cumple: /\p{L}/u.test(n) && /\p{N}/u.test(n) },
      { texto: 'Sin espacios en los extremos', cumple: n.length > 0 && n === n.trim() },
      { texto: 'Sin tu nombre ni tu email', cumple: n.length > 0 && !this.datosPersonales.some(p => simple.includes(p)) },
      { texto: 'Distinta de la actual', cumple: n.length > 0 && n !== this.actual },
      { texto: 'No demasiado larga', cumple: new TextEncoder().encode(n).length <= MAXIMO_BYTES }
    ];
  }

  get coinciden(): boolean {
    return this.confirmacion.length > 0 && this.confirmacion === this.nueva;
  }

  get puedeGuardar(): boolean {
    return !!this.actual && this.reglas.every(r => r.cumple) && this.coinciden && !this.guardando;
  }

  guardar(): void {
    if (!this.puedeGuardar) {
      this.error = !this.actual ? 'Ingresa tu contraseña actual'
        : !this.coinciden ? 'La confirmación no coincide con la contraseña nueva'
          : 'La contraseña nueva no cumple todas las reglas';
      return;
    }
    this.guardando = true;
    this.error = '';
    this.auth.cambiarPassword(this.actual, this.nueva).subscribe({
      next: (r) => {
        this.auth.passwordActualizada(r.token);
        this.guardando = false;
        // No dejar las contraseñas en memoria del formulario.
        this.actual = this.nueva = this.confirmacion = '';
        this.exito = r.mensaje;
        setTimeout(() => this.router.navigate([inicioDelRol()]), 1800);
      },
      error: (e: HttpErrorResponse) => {
        this.guardando = false;
        if (e.status === 0) {
          this.error = 'No hay conexión con el servidor';
        } else if (e.status === 401 || e.status === 403 && e.error?.error !== 'DEBE_CAMBIAR_PASSWORD') {
          this.error = 'Tu sesión ya no es válida. Vuelve a iniciar sesión';
        } else {
          this.error = e.error?.message || 'No se pudo cambiar la contraseña';
        }
      }
    });
  }

  volver(): void {
    this.router.navigate([inicioDelRol()]);
  }

  salir(): void {
    this.auth.cerrarSesion();
    this.router.navigate(['/login']);
  }
}

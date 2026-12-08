import { Injectable } from '@angular/core';

export type Tema = 'light' | 'dark';

/**
 * Guarda y aplica el tema (claro u oscuro).
 * Si el usuario nunca eligió, usa la preferencia de su sistema operativo.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly clave = 'theme';
  tema: Tema;

  constructor() {
    this.tema = this.leerGuardado() ?? this.preferenciaSistema();
    this.aplicar();
  }

  get esOscuro(): boolean {
    return this.tema === 'dark';
  }

  alternar(): void {
    this.tema = this.esOscuro ? 'light' : 'dark';
    this.aplicar();
    try {
      localStorage.setItem(this.clave, this.tema);
    } catch {
      // Sin almacenamiento disponible: el tema solo dura esta sesión.
    }
  }

  private aplicar(): void {
    document.documentElement.dataset['theme'] = this.tema;
  }

  private leerGuardado(): Tema | null {
    try {
      const valor = localStorage.getItem(this.clave);
      return valor === 'dark' || valor === 'light' ? valor : null;
    } catch {
      return null;
    }
  }

  private preferenciaSistema(): Tema {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}

import { Component, HostListener, OnDestroy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';

@Component({
  selector: 'app-main-layout',
  standalone: false,
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout implements OnDestroy {
  // Solo tiene efecto en pantallas chicas; en escritorio el menú siempre se ve.
  menuAbierto = false;

  private navegacion: Subscription;

  constructor(router: Router) {
    this.navegacion = router.events
      .pipe(filter(evento => evento instanceof NavigationEnd))
      .subscribe(() => this.menuAbierto = false);
  }

  @HostListener('document:keydown.escape')
  cerrarConEscape(): void {
    this.menuAbierto = false;
  }

  ngOnDestroy(): void {
    this.navegacion.unsubscribe();
  }
}

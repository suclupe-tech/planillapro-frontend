import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { Login } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';
import { MainLayout } from './layout/main-layout/main-layout';

import { Trabajadores } from './pages/trabajadores/trabajadores';
import { Planillas } from './pages/planillas/planillas';
import { Reportes } from './pages/reportes/reportes';
import { Auditoria } from './pages/auditoria/auditoria';
import { Usuarios } from './pages/usuarios/usuarios';
import { Empresas } from './pages/empresas/empresas';
import { authGuard } from './core/guards/auth-guard';
import { rolGuard } from './core/guards/rol-guard';
import { passwordGuard } from './core/guards/password-guard';
import { CambiarPassword } from './pages/cambiar-password/cambiar-password';
import { Asistencia } from './pages/asistencia/asistencia';
import { Conceptos } from './pages/conceptos/conceptos';
import { Plataforma } from './pages/plataforma/plataforma';

const routes: Routes = [
  {
    path: 'login',
    component: Login
  },
  {
    // Fuera del layout: si el cambio es obligatorio no se carga nada más (el servidor lo rechazaría).
    path: 'cambiar-password',
    component: CambiarPassword,
    canActivate: [authGuard]
  },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard, passwordGuard],
    children: [
      {
        path: 'dashboard',
        component: Dashboard,
        canActivate: [rolGuard]
      },
      {
        path: 'trabajadores',
        component: Trabajadores,
        canActivate: [rolGuard]
      },

      {
        path: 'asistencia',
        component: Asistencia,
        canActivate: [rolGuard]
      },
      {
        path: 'planillas',
        component: Planillas,
        canActivate: [rolGuard]
      },
      {
        path: 'conceptos',
        component: Conceptos,
        canActivate: [rolGuard]
      },
      {
        path: 'reportes',
        component: Reportes,
        canActivate: [rolGuard]
      },
      {
        path: 'auditoria',
        component: Auditoria,
        canActivate: [rolGuard]
      },
      {
        path: 'usuarios',
        component: Usuarios,
        canActivate: [rolGuard]
      },
      {
        path: 'empresas',
        component: Empresas,
        canActivate: [rolGuard]
      },
      {
        // Antes era una página vacía; los accesos se administran en Usuarios.
        path: 'configuracion',
        redirectTo: 'usuarios',
        pathMatch: 'full'
      },
      {
        path: 'plataforma',
        component: Plataforma,
        canActivate: [rolGuard]
      },

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
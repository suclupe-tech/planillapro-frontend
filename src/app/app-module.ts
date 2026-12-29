import { NgModule, provideBrowserGlobalErrorListeners } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing-module';
import { App } from './app';
import { MainLayout } from './layout/main-layout/main-layout';
import { Sidebar } from './layout/sidebar/sidebar';
import { Header } from './layout/header/header';
import { CampanaCumpleanos } from './layout/header/campana-cumpleanos/campana-cumpleanos';
import { AvisoSuscripcion } from './layout/aviso-suscripcion/aviso-suscripcion';
import { HorarioEmpresaComponent } from './pages/empresas/horario-empresa/horario-empresa';
import { FeriadosEmpresaComponent } from './pages/empresas/feriados-empresa/feriados-empresa';
import { Login } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';
import { Trabajadores } from './pages/trabajadores/trabajadores';
import { CeseModal } from './pages/trabajadores/cese-modal/cese-modal';
import { VacacionesModal } from './pages/trabajadores/vacaciones-modal/vacaciones-modal';
import { TRegistroModal } from './pages/trabajadores/tregistro-modal/tregistro-modal';
import { Planillas } from './pages/planillas/planillas';
import { AfpnetModal } from './pages/planillas/afpnet-modal/afpnet-modal';
import { Reportes } from './pages/reportes/reportes';
import { Auditoria } from './pages/auditoria/auditoria';
import { Usuarios } from './pages/usuarios/usuarios';
import { Empresas } from './pages/empresas/empresas';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { SesionExpiradaInterceptor } from './core/interceptors/sesion-expirada';
import { CambiarPassword } from './pages/cambiar-password/cambiar-password';
import { FormsModule } from '@angular/forms';
import { Plataforma } from './pages/plataforma/plataforma';
import { Asistencia } from './pages/asistencia/asistencia';
import { Conceptos } from './pages/conceptos/conceptos';

@NgModule({
  declarations: [
    App,
    MainLayout,
    Sidebar,
    Header,
    CampanaCumpleanos,
    AvisoSuscripcion,
    HorarioEmpresaComponent,
    FeriadosEmpresaComponent,
    Login,
    CambiarPassword,
    Dashboard,
    Trabajadores,
    CeseModal,
    VacacionesModal,
    TRegistroModal,
    Planillas,
    AfpnetModal,
    Reportes,
    Auditoria,
    Usuarios,
    Empresas,
    Asistencia,
    Conceptos,
    Plataforma
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    HttpClientModule,
    FormsModule
  ],
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: HTTP_INTERCEPTORS, useClass: SesionExpiradaInterceptor, multi: true }
  ],
  bootstrap: [App]
})
export class AppModule { }

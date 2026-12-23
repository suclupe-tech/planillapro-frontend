import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { RegimenLaboral } from '../../core/services/empresa';
import { AltaEmpresa, EmpresaCliente, PlataformaService } from '../../core/services/plataforma';

type Filtro = 'TODAS' | 'ACTIVA' | 'SUSPENDIDA';

/**
 * Panel del operador del SaaS: las empresas clientes, el alta de una empresa nueva
 * (con su primer administrador) y la suspensión o reactivación de una empresa.
 */
@Component({
  selector: 'app-plataforma',
  standalone: false,
  templateUrl: './plataforma.html',
  styleUrl: './plataforma.scss',
})
export class Plataforma implements OnInit {
  readonly regimenes: { valor: RegimenLaboral; texto: string }[] = [
    { valor: 'GENERAL', texto: 'General' },
    { valor: 'PEQUENA_EMPRESA', texto: 'Pequeña empresa' },
    { valor: 'MICRO_EMPRESA', texto: 'Microempresa' }
  ];

  empresas: EmpresaCliente[] = [];
  maxEmpresas: number | null = null;
  filtro: Filtro = 'TODAS';
  busqueda = '';

  cargando = true;
  errorCarga = '';
  aviso: { tipo: 'ok' | 'error'; texto: string } | null = null;
  private avisoTimer?: ReturnType<typeof setTimeout>;

  mostrarAlta = false;
  form: AltaEmpresa = this.formularioVacio();
  guardando = false;
  errorAlta = '';

  confirmando: EmpresaCliente | null = null;
  cambiandoEstado = false;

  constructor(private plataformaService: PlataformaService, private router: Router) { }

  ngOnInit(): void {
    if (localStorage.getItem('rolNombre') !== 'SUPER_ADMIN') {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.plataformaService.listar().subscribe({
      next: (resumen) => {
        this.empresas = resumen.empresas;
        this.maxEmpresas = resumen.maxEmpresas;
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.errorCarga = 'No se pudieron cargar las empresas clientes';
      }
    });
  }

  get empresasFiltradas(): EmpresaCliente[] {
    const texto = this.busqueda.trim().toLowerCase();
    return this.empresas.filter(e =>
      (this.filtro === 'TODAS' || e.estado === this.filtro)
      && (!texto || e.razonSocial.toLowerCase().includes(texto) || e.ruc.includes(texto)
        || (e.nombreComercial || '').toLowerCase().includes(texto)));
  }

  get activas(): number {
    return this.empresas.filter(e => e.estado === 'ACTIVA').length;
  }

  get suspendidas(): number {
    return this.empresas.length - this.activas;
  }

  get trabajadoresTotales(): number {
    return this.empresas.reduce((suma, e) => suma + e.trabajadoresActivos, 0);
  }

  get topeAlcanzado(): boolean {
    return this.maxEmpresas !== null && this.empresas.length >= this.maxEmpresas;
  }

  textoRegimen(regimen: RegimenLaboral): string {
    return this.regimenes.find(r => r.valor === regimen)?.texto || regimen;
  }

  // ---------- Alta ----------

  abrirAlta(): void {
    this.form = this.formularioVacio();
    this.errorAlta = '';
    this.mostrarAlta = true;
  }

  cerrarAlta(): void {
    if (!this.guardando) {
      this.mostrarAlta = false;
    }
  }

  guardar(): void {
    const error = this.validar();
    if (error) {
      this.errorAlta = error;
      return;
    }
    this.guardando = true;
    this.errorAlta = '';
    this.plataformaService.crear(this.form).subscribe({
      next: (empresa) => {
        this.guardando = false;
        this.mostrarAlta = false;
        this.empresas = [empresa, ...this.empresas];
        this.mostrarAviso('ok', `Se creó ${empresa.razonSocial}; su administrador ya puede ingresar con ${empresa.administradorEmail}`);
      },
      error: (e: HttpErrorResponse) => {
        this.guardando = false;
        this.errorAlta = this.mensajeError(e, 'No se pudo crear la empresa');
      }
    });
  }

  private validar(): string {
    const f = this.form;
    if (!/^(10|15|17|20)\d{9}$/.test(f.ruc.trim())) {
      return 'El RUC debe tener 11 dígitos y empezar con 10, 15, 17 o 20';
    }
    if (!f.razonSocial.trim()) {
      return 'Ingresa la razón social';
    }
    if (!f.adminNombres.trim() || !f.adminApellidos.trim()) {
      return 'Ingresa los nombres y apellidos del administrador';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.adminEmail.trim())) {
      return 'Ingresa un email válido para el administrador';
    }
    if (f.adminPassword.length < 10) {
      return 'La contraseña inicial debe tener al menos 10 caracteres';
    }
    return '';
  }

  // ---------- Suspender / reactivar ----------

  pedirCambioEstado(empresa: EmpresaCliente): void {
    this.confirmando = empresa;
  }

  confirmarCambioEstado(): void {
    const empresa = this.confirmando;
    if (!empresa) {
      return;
    }
    const nuevo = empresa.estado === 'ACTIVA' ? 'SUSPENDIDA' : 'ACTIVA';
    this.cambiandoEstado = true;
    this.plataformaService.cambiarEstado(empresa.id, nuevo).subscribe({
      next: (actualizada) => {
        this.cambiandoEstado = false;
        this.confirmando = null;
        this.empresas = this.empresas.map(e => e.id === actualizada.id ? actualizada : e);
        this.mostrarAviso('ok', nuevo === 'SUSPENDIDA'
          ? `${actualizada.razonSocial} quedó suspendida: sus usuarios ya no pueden ingresar`
          : `${actualizada.razonSocial} se reactivó`);
      },
      error: (e: HttpErrorResponse) => {
        this.cambiandoEstado = false;
        this.confirmando = null;
        this.mostrarAviso('error', this.mensajeError(e, 'No se pudo cambiar el estado de la empresa'));
      }
    });
  }

  // ---------- Ayudas ----------

  private formularioVacio(): AltaEmpresa {
    return {
      ruc: '', razonSocial: '', nombreComercial: '', regimenLaboral: 'GENERAL',
      adminNombres: '', adminApellidos: '', adminEmail: '', adminPassword: ''
    };
  }

  private mensajeError(error: HttpErrorResponse, porDefecto: string): string {
    if (error.status === 0) {
      return 'No hay conexión con el servidor';
    }
    if (error.status === 401) {
      return 'Tu sesión expiró. Vuelve a iniciar sesión';
    }
    if (error.status === 403) {
      return 'No tienes permiso para esta acción';
    }
    return error.error?.message || porDefecto;
  }

  private mostrarAviso(tipo: 'ok' | 'error', texto: string): void {
    this.aviso = { tipo, texto };
    clearTimeout(this.avisoTimer);
    this.avisoTimer = setTimeout(() => this.aviso = null, 6000);
  }
}

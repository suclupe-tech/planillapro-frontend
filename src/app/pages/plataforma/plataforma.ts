import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { RegimenLaboral } from '../../core/services/empresa';
import { AltaEmpresa, EmpresaCliente, PlataformaService } from '../../core/services/plataforma';
import { EstadoSuscripcion } from '../../core/services/suscripcion';

type Filtro = 'TODAS' | 'ACTIVA' | 'SUSPENDIDA';

/**
 * Panel del operador del SaaS: las empresas clientes, el alta de una empresa nueva
 * (con su primer administrador), el registro de pagos (fecha "pagado hasta") y la suspensión
 * o reactivación de una empresa.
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

  pagoDe: EmpresaCliente | null = null;
  fechaPago = '';
  sinControlDePago = false;
  guardandoPago = false;
  errorPago = '';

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

  /** Empresas por vencer, en días de gracia o en solo lectura. */
  get porCobrar(): number {
    return this.empresas.filter(e => ['POR_VENCER', 'EN_GRACIA', 'SOLO_LECTURA'].includes(e.estadoSuscripcion)).length;
  }

  textoSuscripcion(estado: EstadoSuscripcion): string {
    switch (estado) {
      case 'AL_DIA': return 'Al día';
      case 'POR_VENCER': return 'Por vencer';
      case 'EN_GRACIA': return 'Vencida (gracia)';
      case 'SOLO_LECTURA': return 'Solo lectura';
      default: return 'Sin control';
    }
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

  // ---------- Pagos ----------

  abrirPago(empresa: EmpresaCliente): void {
    this.pagoDe = empresa;
    this.sinControlDePago = false;
    this.errorPago = '';
    this.renovar(1);
  }

  cerrarPago(): void {
    if (!this.guardandoPago) {
      this.pagoDe = null;
    }
  }

  /** Propone la nueva fecha: N meses desde el vencimiento actual, o desde hoy si ya venció. */
  renovar(meses: number): void {
    if (!this.pagoDe) {
      return;
    }
    const hoy = Plataforma.hoy();
    const actual = this.pagoDe.pagadoHasta;
    const base = actual && actual >= hoy ? actual : hoy;
    this.fechaPago = Plataforma.sumarMeses(base, meses);
    this.sinControlDePago = false;
  }

  guardarPago(): void {
    const empresa = this.pagoDe;
    if (!empresa) {
      return;
    }
    if (!this.sinControlDePago && !/^\d{4}-\d{2}-\d{2}$/.test(this.fechaPago)) {
      this.errorPago = 'Indica hasta qué fecha queda pagado';
      return;
    }
    this.guardandoPago = true;
    this.errorPago = '';
    this.plataformaService.registrarPago(empresa.id, this.sinControlDePago ? null : this.fechaPago).subscribe({
      next: (actualizada) => {
        this.guardandoPago = false;
        this.pagoDe = null;
        this.empresas = this.empresas.map(e => e.id === actualizada.id ? actualizada : e);
        this.mostrarAviso('ok', actualizada.pagadoHasta
          ? `${actualizada.razonSocial} queda pagada hasta el ${Plataforma.formatear(actualizada.pagadoHasta)}`
          : `${actualizada.razonSocial} ya no tiene control de pago`);
      },
      error: (e: HttpErrorResponse) => {
        this.guardandoPago = false;
        this.errorPago = this.mensajeError(e, 'No se pudo registrar el pago');
      }
    });
  }

  /** Fecha de hoy en el navegador, como yyyy-MM-dd. */
  static hoy(): string {
    const d = new Date();
    return Plataforma.iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  /** Suma meses a una fecha yyyy-MM-dd; si el día no existe en el mes destino, usa el último día (31/01 + 1 = 28/02). */
  static sumarMeses(fecha: string, meses: number): string {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const total = (mes - 1) + meses;
    const anioDestino = anio + Math.floor(total / 12);
    const mesDestino = (total % 12 + 12) % 12 + 1;
    const ultimoDia = new Date(anioDestino, mesDestino, 0).getDate();
    return Plataforma.iso(anioDestino, mesDestino, Math.min(dia, ultimoDia));
  }

  static formatear(fecha: string): string {
    const [anio, mes, dia] = fecha.split('-');
    return `${dia}/${mes}/${anio}`;
  }

  private static iso(anio: number, mes: number, dia: number): string {
    return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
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

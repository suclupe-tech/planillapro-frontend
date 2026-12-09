import { Component, OnInit } from '@angular/core';
import {
  AlertaVacaciones,
  MotivoCese,
  Trabajador,
  TrabajadorService,
  VacacionesTrabajador
} from '../../core/services/trabajador';
import { Boleta, FormatoBoleta, LineaBoleta, PlanillaService } from '../../core/services/planilla';

/** Motivos de cese que acepta el backend. */
const MOTIVOS_CESE: { valor: MotivoCese; texto: string }[] = [
  { valor: 'RENUNCIA', texto: 'Renuncia' },
  { valor: 'TERMINO_CONTRATO', texto: 'Término de contrato' },
  { valor: 'MUTUO_DISENSO', texto: 'Mutuo disenso' },
  { valor: 'DESPIDO_ARBITRARIO', texto: 'Despido arbitrario (sin causa justa)' },
  { valor: 'DESPIDO', texto: 'Despido por falta grave' },
  { valor: 'JUBILACION', texto: 'Jubilación' },
  { valor: 'FALLECIMIENTO', texto: 'Fallecimiento' },
  { valor: 'OTRO', texto: 'Otro' }
];

interface FormularioTrabajador {
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  numeroDocumento: string;
  cargo: string;
  area: string;
  sueldoBase: number;
  fechaIngreso: string;
  telefono: string;
  email: string;
  direccion: string;
  tipoContrato: string;
  regimenLaboral: string;
  // Datos para el cálculo de la planilla
  sistemaPension: 'ONP' | 'AFP';
  afp: string;
  tipoComisionAfp: '' | 'FLUJO' | 'MIXTA';
  cuspp: string;
  tieneAsignacionFamiliar: boolean;
  empresaId: number;
}

@Component({
  selector: 'app-trabajadores',
  standalone: false,
  templateUrl: './trabajadores.html',
  styleUrl: './trabajadores.scss'
})
export class Trabajadores implements OnInit {
  trabajadores: Trabajador[] = [];
  trabajadoresFiltrados: Trabajador[] = [];

  terminoBusqueda = '';
  filtroEstado = 'TODOS';

  loading = true;
  errorMessage = '';
  successMessage = '';
  guardando = false;
  mostrarFormulario = false;
  modoFormulario: 'CREAR' | 'EDITAR' | 'VER' = 'CREAR';
  trabajadorSeleccionadoId: number | null = null;

  nuevoTrabajador: FormularioTrabajador = this.formularioVacio();
  estadoSeleccionado = 'ACTIVO';

  readonly afps = ['HABITAT', 'INTEGRA', 'PRIMA', 'PROFUTURO'];

  // Vacaciones
  alertasVacaciones = new Map<number, AlertaVacaciones>();
  trabajadorVacaciones: Trabajador | null = null;
  vacaciones: VacacionesTrabajador | null = null;
  nuevaVacacion = { fechaInicio: '', fechaFin: '', observacion: '' };
  guardandoVacacion = false;
  errorVacaciones = '';
  saldoCese: number | null = null;

  // Modal "Cese y liquidación"
  readonly motivosCese = MOTIVOS_CESE;
  trabajadorCese: Trabajador | null = null;
  fechaCese = '';
  motivoCese: MotivoCese = 'RENUNCIA';
  diasVacacionesPendientes = 0;
  fechaFinContrato = '';
  calculandoLiquidacion = false;
  errorLiquidacion = '';
  liquidacion: Boleta | null = null;

  constructor(
    private trabajadorService: TrabajadorService,
    private planillaService: PlanillaService
  ) { }

  // ---------- Vacaciones ----------

  cargarAlertasVacaciones(): void {
    this.trabajadorService.alertasVacaciones().subscribe({
      next: (alertas) => this.alertasVacaciones = new Map(alertas.map(a => [a.trabajadorId, a])),
      error: () => this.alertasVacaciones = new Map()
    });
  }

  /** Aviso para la lista: vacaciones vencidas, o pendientes que vencen en menos de 60 días. */
  avisoVacaciones(trabajador: Trabajador): { tipo: 'vencidas' | 'por-vencer'; texto: string } | null {
    const alerta = this.alertasVacaciones.get(trabajador.id);
    if (!alerta || trabajador.estado !== 'ACTIVO') {
      return null;
    }
    if (alerta.vencidos > 0) {
      return { tipo: 'vencidas', texto: `${alerta.vencidos} días de vacaciones vencidos` };
    }
    if (alerta.pendientes > 0 && alerta.proximoVencimiento) {
      const dias = (Date.parse(alerta.proximoVencimiento) - Date.now()) / 86_400_000;
      if (dias <= 60) {
        return { tipo: 'por-vencer', texto: `${alerta.pendientes} días vencen el ${this.formatearFecha(alerta.proximoVencimiento)}` };
      }
    }
    return null;
  }

  abrirVacaciones(trabajador: Trabajador): void {
    this.trabajadorVacaciones = trabajador;
    this.vacaciones = null;
    this.nuevaVacacion = { fechaInicio: '', fechaFin: '', observacion: '' };
    this.errorVacaciones = '';
    this.recargarVacaciones();
  }

  cerrarVacaciones(): void {
    this.trabajadorVacaciones = null;
  }

  private recargarVacaciones(): void {
    if (!this.trabajadorVacaciones) {
      return;
    }
    this.trabajadorService.vacaciones(this.trabajadorVacaciones.id).subscribe({
      next: (datos) => this.vacaciones = datos,
      error: (error) => this.errorVacaciones = error.error?.message || 'No se pudo cargar las vacaciones'
    });
  }

  /** Días calendario del periodo que se está registrando. */
  get diasNuevaVacacion(): number {
    const { fechaInicio, fechaFin } = this.nuevaVacacion;
    if (!fechaInicio || !fechaFin || fechaFin < fechaInicio) {
      return 0;
    }
    return Math.round((Date.parse(fechaFin) - Date.parse(fechaInicio)) / 86_400_000) + 1;
  }

  registrarVacacion(): void {
    if (!this.trabajadorVacaciones) {
      return;
    }
    if (!this.diasNuevaVacacion) {
      this.errorVacaciones = 'Indica un rango de fechas válido';
      return;
    }
    this.guardandoVacacion = true;
    this.errorVacaciones = '';
    this.trabajadorService.registrarVacacion(this.trabajadorVacaciones.id, this.nuevaVacacion).subscribe({
      next: () => {
        this.guardandoVacacion = false;
        this.nuevaVacacion = { fechaInicio: '', fechaFin: '', observacion: '' };
        this.recargarVacaciones();
        this.cargarAlertasVacaciones();
      },
      error: (error) => {
        this.guardandoVacacion = false;
        this.errorVacaciones = error.error?.message || 'No se pudo registrar las vacaciones';
      }
    });
  }

  eliminarVacacion(vacacionId: number): void {
    if (!this.trabajadorVacaciones || !confirm('¿Eliminar este periodo de vacaciones?')) {
      return;
    }
    this.trabajadorService.eliminarVacacion(this.trabajadorVacaciones.id, vacacionId).subscribe({
      next: () => {
        this.recargarVacaciones();
        this.cargarAlertasVacaciones();
      },
      error: (error) => this.errorVacaciones = error.error?.message || 'No se pudo eliminar'
    });
  }

  // ---------- Cese y liquidación ----------

  abrirCese(trabajador: Trabajador): void {
    const hoy = new Date();
    this.trabajadorCese = trabajador;
    this.fechaCese = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    this.motivoCese = 'RENUNCIA';
    this.diasVacacionesPendientes = 0;
    this.fechaFinContrato = '';
    this.errorLiquidacion = '';
    this.liquidacion = null;
    this.actualizarSaldoCese();
  }

  /** Propone los días pendientes según el registro de vacaciones a la fecha de cese. */
  actualizarSaldoCese(): void {
    const trabajador = this.trabajadorCese;
    this.saldoCese = null;
    if (!trabajador || !this.fechaCese) {
      return;
    }
    this.trabajadorService.vacaciones(trabajador.id, this.fechaCese).subscribe({
      next: (datos) => {
        this.saldoCese = Math.max(0, datos.saldo.pendientes);
        this.diasVacacionesPendientes = this.saldoCese;
      }
    });
  }

  /** Despido arbitrario de un contrato a plazo fijo: la indemnización depende de cuándo terminaba. */
  get pideFinContrato(): boolean {
    return this.motivoCese === 'DESPIDO_ARBITRARIO' && this.trabajadorCese?.tipoContrato === 'PLAZO_FIJO';
  }

  cerrarCese(): void {
    this.trabajadorCese = null;
    this.liquidacion = null;
  }

  calcularLiquidacion(): void {
    if (!this.trabajadorCese) {
      return;
    }
    if (!this.fechaCese) {
      this.errorLiquidacion = 'Indica la fecha de cese';
      return;
    }
    if (this.pideFinContrato && !this.fechaFinContrato) {
      this.errorLiquidacion = 'Indica la fecha de fin del contrato a plazo fijo';
      return;
    }
    const dias = Number(this.diasVacacionesPendientes) || 0;
    if (dias < 0 || dias > 90) {
      this.errorLiquidacion = 'Los días de vacaciones pendientes deben estar entre 0 y 90';
      return;
    }

    this.calculandoLiquidacion = true;
    this.errorLiquidacion = '';

    this.trabajadorService.liquidar(this.trabajadorCese.id, {
      fechaCese: this.fechaCese,
      motivoCese: this.motivoCese,
      diasVacacionesPendientes: dias,
      fechaFinContrato: this.pideFinContrato ? this.fechaFinContrato : undefined
    }).subscribe({
      next: (liquidacion) => {
        this.liquidacion = liquidacion;
        this.calculandoLiquidacion = false;
        this.cargarTrabajadores();
      },
      error: (error) => {
        this.errorLiquidacion = error.error?.message || 'No se pudo calcular la liquidación';
        this.calculandoLiquidacion = false;
      }
    });
  }

  descargarLiquidacion(formato: FormatoBoleta): void {
    const l = this.liquidacion;
    if (!l?.periodoPlanillaId) {
      return;
    }
    this.planillaService.descargarBoletaPdf(l.periodoPlanillaId, l.trabajadorId, formato).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `liquidacion-${l.trabajadorDocumento}${formato === 'DUPLICADO' ? '-duplicado' : ''}.pdf`;
        enlace.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.errorLiquidacion = 'No se pudo descargar el PDF'
    });
  }

  /** Explicación corta de cada concepto de la liquidación (viene del backend). */
  detalleLinea(linea: LineaBoleta): string | null {
    const obs = linea.observacion || '';
    return obs && !obs.startsWith('Calculado') ? obs.split('\n').join(' · ') : null;
  }

  ngOnInit(): void {
    this.cargarTrabajadores();
  }

  cargarTrabajadores(): void {
    this.loading = true;
    this.errorMessage = '';

    this.trabajadorService.obtenerTrabajadoresEmpresaActual().subscribe({
      next: (data) => {
        this.trabajadores = data;
        this.aplicarFiltros();
        this.loading = false;
        this.cargarAlertasVacaciones();
      },
      error: (error) => {
        console.log('ERROR TRABAJADORES COMPLETO:', error);
        console.log('STATUS:', error.status);
        console.log('MENSAJE BACKEND:', error.error);

        this.errorMessage = 'No se pudo cargar la lista de trabajadores';
        this.loading = false;
      }
    });
  }

  aplicarFiltros(): void {
    const texto = this.terminoBusqueda.toLowerCase().trim();

    this.trabajadoresFiltrados = this.trabajadores.filter(trabajador => {
      const nombreCompleto = `${trabajador.nombres} ${trabajador.apellidos}`.toLowerCase();
      const documento = trabajador.numeroDocumento?.toLowerCase() || '';
      const cargo = trabajador.cargo?.toLowerCase() || '';
      const area = trabajador.area?.toLowerCase() || '';

      const coincideBusqueda =
        nombreCompleto.includes(texto) ||
        documento.includes(texto) ||
        cargo.includes(texto) ||
        area.includes(texto);

      const coincideEstado =
        this.filtroEstado === 'TODOS' ||
        trabajador.estado === this.filtroEstado;

      return coincideBusqueda && coincideEstado;
    });
  }

  cambiarFiltroEstado(estado: string): void {
    this.filtroEstado = estado;
    this.aplicarFiltros();
  }

  abrirFormulario(): void {
    this.mostrarFormulario = true;
    this.modoFormulario = 'CREAR';
    this.trabajadorSeleccionadoId = null;
    this.limpiarFormulario();
  }

  limpiarFormulario(): void {
    this.nuevoTrabajador = this.formularioVacio();
  }

  private formularioVacio(): FormularioTrabajador {
    return {
      nombres: '',
      apellidos: '',
      tipoDocumento: 'DNI',
      numeroDocumento: '',
      cargo: '',
      area: '',
      sueldoBase: 0,
      fechaIngreso: '',
      telefono: '',
      email: '',
      direccion: '',
      tipoContrato: 'INDETERMINADO',
      regimenLaboral: 'GENERAL',
      sistemaPension: 'ONP',
      afp: '',
      tipoComisionAfp: '',
      cuspp: '',
      tieneAsignacionFamiliar: false,
      empresaId: Number(localStorage.getItem('empresaId'))
    };
  }

  private formularioDesde(trabajador: Trabajador): FormularioTrabajador {
    return {
      nombres: trabajador.nombres,
      apellidos: trabajador.apellidos,
      tipoDocumento: trabajador.tipoDocumento,
      numeroDocumento: trabajador.numeroDocumento,
      cargo: trabajador.cargo,
      area: trabajador.area,
      sueldoBase: trabajador.sueldoBase,
      fechaIngreso: trabajador.fechaIngreso,
      telefono: trabajador.telefono,
      email: trabajador.email,
      direccion: trabajador.direccion,
      tipoContrato: trabajador.tipoContrato,
      regimenLaboral: trabajador.regimenLaboral,
      sistemaPension: trabajador.sistemaPension === 'AFP' ? 'AFP' : 'ONP',
      afp: trabajador.afp || '',
      tipoComisionAfp: trabajador.tipoComisionAfp || '',
      cuspp: trabajador.cuspp || '',
      tieneAsignacionFamiliar: !!trabajador.tieneAsignacionFamiliar,
      empresaId: Number(localStorage.getItem('empresaId'))
    };
  }

  /**
   * Lo que se envía al backend. Si es ONP, no se mandan datos de AFP
   * (el backend los rechaza si llegan vacíos).
   */
  private datosParaEnviar() {
    const f = this.nuevoTrabajador;
    const esAfp = f.sistemaPension === 'AFP';

    return {
      ...f,
      afp: esAfp ? f.afp : null,
      tipoComisionAfp: esAfp ? f.tipoComisionAfp : null,
      cuspp: esAfp && f.cuspp.trim() ? f.cuspp.trim().toUpperCase() : null
    };
  }

  /** Texto corto para la tabla y la ficha: "ONP" o "AFP Prima · Flujo". */
  descripcionPension(t: { sistemaPension: string | null; afp: string | null; tipoComisionAfp: string | null }): string {
    if (t.sistemaPension !== 'AFP') {
      return 'ONP';
    }
    const afp = t.afp ? this.formatearTextoNombre(t.afp) : '?';
    const comision = t.tipoComisionAfp === 'MIXTA' ? 'Mixta' : t.tipoComisionAfp === 'FLUJO' ? 'Flujo' : '?';
    return `AFP ${afp} · ${comision}`;
  }

  cerrarFormulario(): void {
    this.mostrarFormulario = false;
    this.limpiarFormulario();
  }

  formatearTextoNombre(texto: string): string {
    return texto
      .toLowerCase()
      .trim()
      .split(' ')
      .filter(palabra => palabra.length > 0)
      .map(palabra => palabra.charAt(0).toUpperCase() + palabra.slice(1))
      .join(' ');
  }

  verTrabajador(trabajador: Trabajador): void {
    this.modoFormulario = 'VER';
    this.trabajadorSeleccionadoId = trabajador.id;
    this.estadoSeleccionado = trabajador.estado;

    this.nuevoTrabajador = this.formularioDesde(trabajador);

    this.mostrarFormulario = true;
  }

  editarTrabajador(trabajador: Trabajador): void {
    this.modoFormulario = 'EDITAR';
    this.trabajadorSeleccionadoId = trabajador.id;

    this.nuevoTrabajador = this.formularioDesde(trabajador);

    this.mostrarFormulario = true;
  }

  guardarTrabajador(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (
      !this.nuevoTrabajador.nombres ||
      !this.nuevoTrabajador.apellidos ||
      !this.nuevoTrabajador.numeroDocumento ||
      !this.nuevoTrabajador.cargo ||
      !this.nuevoTrabajador.sueldoBase ||
      !this.nuevoTrabajador.fechaIngreso
    ) {
      this.errorMessage = 'Complete los campos obligatorios del trabajador';
      return;
    }

    if (
      this.nuevoTrabajador.tipoDocumento === 'DNI' &&
      !/^\d{8}$/.test(this.nuevoTrabajador.numeroDocumento)
    ) {
      this.errorMessage = 'El DNI debe tener exactamente 8 dígitos';
      return;
    }

    if (
      this.nuevoTrabajador.tipoDocumento === 'CE' &&
      !/^[A-Za-z0-9]{9,12}$/.test(this.nuevoTrabajador.numeroDocumento)
    ) {
      this.errorMessage = 'El carnet de extranjería debe tener entre 9 y 12 caracteres';
      return;
    }

    if (
      this.nuevoTrabajador.sistemaPension === 'AFP' &&
      (!this.nuevoTrabajador.afp || !this.nuevoTrabajador.tipoComisionAfp)
    ) {
      this.errorMessage = 'Si el trabajador está en AFP, elija la AFP y el tipo de comisión';
      return;
    }

    if (
      this.nuevoTrabajador.sistemaPension === 'AFP' &&
      this.nuevoTrabajador.cuspp.trim() &&
      !/^[A-Za-z0-9]{12}$/.test(this.nuevoTrabajador.cuspp.trim())
    ) {
      this.errorMessage = 'El CUSPP debe tener 12 caracteres (letras y números)';
      return;
    }

    this.nuevoTrabajador.nombres = this.formatearTextoNombre(this.nuevoTrabajador.nombres);
    this.nuevoTrabajador.apellidos = this.formatearTextoNombre(this.nuevoTrabajador.apellidos);
    this.nuevoTrabajador.cargo = this.formatearTextoNombre(this.nuevoTrabajador.cargo);
    this.nuevoTrabajador.area = this.formatearTextoNombre(this.nuevoTrabajador.area);

    this.guardando = true;

    if (this.modoFormulario === 'EDITAR' && this.trabajadorSeleccionadoId) {
      this.actualizarTrabajador();
    } else {
      this.crearTrabajador();
    }
  }

  crearTrabajador(): void {
    this.trabajadorService.crearTrabajador(this.datosParaEnviar()).subscribe({
      next: () => {
        this.mostrarFormulario = false;
        this.limpiarFormulario();

        this.trabajadorService.obtenerTrabajadoresEmpresaActual().subscribe({
          next: (data) => {
            this.trabajadores = data;
            this.aplicarFiltros();
            this.successMessage = 'Trabajador registrado correctamente';
            this.guardando = false;

            setTimeout(() => {
              this.successMessage = '';
            }, 3000);
          },
          error: (error) => {
            console.log('ERROR RECARGAR TRABAJADORES:', error);
            this.errorMessage = 'El trabajador se registró, pero no se pudo actualizar la tabla';
            this.guardando = false;
          }
        });
      },
      error: (error) => {
        console.log('ERROR CREAR TRABAJADOR:', error);
        console.log('MENSAJE BACKEND:', error.error);

        this.errorMessage = error.error?.message || 'No se pudo registrar el trabajador';
        this.guardando = false;
      }
    });
  }

  actualizarTrabajador(): void {
    if (!this.trabajadorSeleccionadoId) {
      this.errorMessage = 'No se encontró el trabajador seleccionado';
      this.guardando = false;
      return;
    }

    this.trabajadorService.actualizarTrabajador(
      this.trabajadorSeleccionadoId,
      this.datosParaEnviar()
    ).subscribe({
      next: () => {
        this.mostrarFormulario = false;
        this.limpiarFormulario();

        this.trabajadorService.obtenerTrabajadoresEmpresaActual().subscribe({
          next: (data) => {
            this.trabajadores = data;
            this.aplicarFiltros();
            this.successMessage = 'Trabajador actualizado correctamente';
            this.guardando = false;

            setTimeout(() => {
              this.successMessage = '';
            }, 3000);
          },
          error: (error) => {
            console.log('ERROR RECARGAR TRABAJADORES:', error);
            this.errorMessage = 'El trabajador se actualizó, pero no se pudo actualizar la tabla';
            this.guardando = false;
          }
        });
      },
      error: (error) => {
        console.log('ERROR ACTUALIZAR TRABAJADOR:', error);
        console.log('MENSAJE BACKEND:', error.error);

        this.errorMessage = error.error?.message || 'No se pudo actualizar el trabajador';
        this.guardando = false;
      }
    });
  }

reactivarTrabajador(trabajador: Trabajador): void {
  const confirmar = confirm(
    `¿Deseas reactivar al trabajador ${trabajador.nombres} ${trabajador.apellidos}?`
  );

  if (!confirmar) {
    return;
  }

  this.trabajadorService.reactivar(trabajador.id).subscribe({
    next: () => {
      this.trabajadorService.obtenerTrabajadoresEmpresaActual().subscribe({
        next: (data) => {
          this.trabajadores = data;
          this.aplicarFiltros();
          this.successMessage = 'Trabajador reactivado correctamente';

          setTimeout(() => {
            this.successMessage = '';
          }, 3000);
        }
      });
    },
    error: (error) => {
      console.log('ERROR REACTIVAR TRABAJADOR:', error);
      console.log('MENSAJE BACKEND:', error.error);

      this.errorMessage = error.error?.message || 'No se pudo reactivar el trabajador';
    }
  });
}  

  formatearMoneda(valor: number): string {
    return `S/ ${(valor || 0).toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  formatearFecha(fecha: string | null | undefined): string {
    if (!fecha) return '-';

    // "2026-03-01" → "01/03/2026" sin pasar por Date: new Date("2026-03-01")
    // se interpreta en UTC y en Perú (UTC-5) mostraba el día anterior.
    const [anio, mes, dia] = fecha.substring(0, 10).split('-');
    return dia && mes && anio ? `${dia}/${mes}/${anio}` : fecha;
  }

  obtenerClaseEstado(estado: string | null | undefined): string {
    if (!estado) return 'status-badge';

    return estado === 'ACTIVO'
      ? 'status-badge active'
      : 'status-badge inactive';
  }
}
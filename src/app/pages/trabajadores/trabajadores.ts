import { Component, OnInit } from '@angular/core';
import {
  AlertaVacaciones,
  OcupacionSunat,
  PlanillaCerrada,
  Trabajador,
  TrabajadorService
} from '../../core/services/trabajador';
import { formatearFecha, formatearTextoNombre } from '../../core/utils/formato';

/** Tabla 9 de SUNAT. */
const SITUACIONES_EDUCATIVAS = [
  'Sin educación formal', 'Especial incompleta', 'Especial completa', 'Primaria incompleta', 'Primaria completa',
  'Secundaria incompleta', 'Secundaria completa', 'Técnica incompleta', 'Técnica completa',
  'Superior incompleta (instituto)', 'Superior completa (instituto)', 'Universitaria incompleta',
  'Universitaria completa', 'Bachiller', 'Titulado', 'Maestría incompleta', 'Maestría completa',
  'Grado de maestría', 'Doctorado incompleto', 'Doctorado completo', 'Grado de doctor'
].map((texto, i) => ({ codigo: String(i + 1).padStart(2, '0'), texto }));

/** Tabla 12 de SUNAT: modalidades del contrato a plazo fijo (D.Leg. 728). */
const MODALIDADES_CONTRATO = [
  { codigo: '3', texto: 'Inicio o incremento de actividad' },
  { codigo: '4', texto: 'Necesidades del mercado' },
  { codigo: '5', texto: 'Reconversión empresarial' },
  { codigo: '6', texto: 'Ocasional' },
  { codigo: '7', texto: 'Suplencia' },
  { codigo: '8', texto: 'Emergencia' },
  { codigo: '9', texto: 'Obra determinada o servicio específico' },
  { codigo: '10', texto: 'Intermitente' },
  { codigo: '11', texto: 'Temporada' },
  { codigo: '12', texto: 'Exportación no tradicional' },
  { codigo: '13', texto: 'Extranjero' }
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
  codigoMarcacion: string;
  // Datos para el T-Registro de SUNAT
  fechaNacimiento: string;
  sexo: '' | 'M' | 'F';
  categoriaOcupacional: string;
  excepcionDescanso: string;
  exclusionJornada: string;
  ocupacionCodigo: string;
  situacionEducativa: string;
  modalidadContrato: string;
  discapacidad: boolean;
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
  readonly situacionesEducativas = SITUACIONES_EDUCATIVAS;
  readonly modalidadesContrato = MODALIDADES_CONTRATO;

  // Ocupación (Tabla 30 de SUNAT)
  ocupacionTexto = '';
  ocupaciones: OcupacionSunat[] = [];
  private busquedaOcupacion?: ReturnType<typeof setTimeout>;

  // Modales: cada uno es su propio componente (carpetas de esta página).
  mostrarTRegistro = false;
  trabajadorVacaciones: Trabajador | null = null;
  trabajadorCese: Trabajador | null = null;

  /** Al editar: planillas cerradas del trabajador y la fecha de ingreso con la que se calcularon. */
  planillasCerradas: PlanillaCerrada[] = [];
  ingresoOriginal: string | null = null;

  alertasVacaciones = new Map<number, AlertaVacaciones>();

  readonly formatearFecha = formatearFecha;
  readonly formatearTextoNombre = formatearTextoNombre;

  constructor(private trabajadorService: TrabajadorService) { }

  // ---------- Avisos de vacaciones en la lista ----------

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
    this.errorMessage = '';
    this.mostrarFormulario = true;
    this.modoFormulario = 'CREAR';
    this.trabajadorSeleccionadoId = null;
    this.limpiarFormulario();
  }

  limpiarFormulario(): void {
    this.nuevoTrabajador = this.formularioVacio();
    this.ocupacionTexto = '';
    this.ocupaciones = [];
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
      codigoMarcacion: '',
      fechaNacimiento: '',
      sexo: '',
      categoriaOcupacional: '',
      excepcionDescanso: '',
      exclusionJornada: '',
      ocupacionCodigo: '',
      situacionEducativa: '',
      modalidadContrato: '',
      discapacidad: false,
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
      codigoMarcacion: trabajador.codigoMarcacion || '',
      fechaNacimiento: trabajador.fechaNacimiento || '',
      sexo: trabajador.sexo || '',
      categoriaOcupacional: trabajador.categoriaOcupacional || '',
      excepcionDescanso: trabajador.excepcionDescanso || '',
      exclusionJornada: trabajador.exclusionJornada || '',
      ocupacionCodigo: trabajador.ocupacionCodigo || '',
      situacionEducativa: trabajador.situacionEducativa || '',
      modalidadContrato: trabajador.modalidadContrato || '',
      discapacidad: !!trabajador.discapacidad,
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
      cuspp: esAfp && f.cuspp.trim() ? f.cuspp.trim().toUpperCase() : null,
      fechaNacimiento: f.fechaNacimiento || null,
      codigoMarcacion: f.codigoMarcacion.trim() || null,
      modalidadContrato: f.tipoContrato === 'PLAZO_FIJO' ? f.modalidadContrato : ''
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
    // El error era del formulario: no debe quedar en la página al cerrarlo.
    this.errorMessage = '';
    this.limpiarFormulario();
  }

  private textoOcupacion(t: Trabajador): string {
    return t.ocupacionCodigo ? `${t.ocupacionCodigo} · ${t.ocupacionNombre || ''}` : '';
  }

  /** Busca en la Tabla 30 mientras se escribe (espera 300 ms). */
  buscarOcupacion(): void {
    this.nuevoTrabajador.ocupacionCodigo = '';
    clearTimeout(this.busquedaOcupacion);
    const texto = this.ocupacionTexto.trim();
    if (texto.length < 2) {
      this.ocupaciones = [];
      return;
    }
    this.busquedaOcupacion = setTimeout(() => {
      this.trabajadorService.buscarOcupaciones(texto, this.nuevoTrabajador.categoriaOcupacional).subscribe({
        next: (lista) => this.ocupaciones = lista,
        error: () => this.ocupaciones = []
      });
    }, 300);
  }

  elegirOcupacion(o: OcupacionSunat): void {
    this.nuevoTrabajador.ocupacionCodigo = o.codigo;
    this.ocupacionTexto = `${o.codigo} · ${o.nombre}`;
    this.ocupaciones = [];
  }

  /** Al cambiar de categoría, la ocupación elegida puede dejar de ser válida. */
  cambiarCategoria(): void {
    this.nuevoTrabajador.ocupacionCodigo = '';
    this.ocupacionTexto = '';
    this.ocupaciones = [];
  }

  textoSituacionEducativa(codigo: string): string {
    return this.situacionesEducativas.find(s => s.codigo === codigo)?.texto || '-';
  }

  textoModalidad(codigo: string): string {
    return this.modalidadesContrato.find(m => m.codigo === codigo)?.texto || '-';
  }

  verTrabajador(trabajador: Trabajador): void {
    this.modoFormulario = 'VER';
    this.trabajadorSeleccionadoId = trabajador.id;
    this.estadoSeleccionado = trabajador.estado;

    this.nuevoTrabajador = this.formularioDesde(trabajador);
    this.ocupacionTexto = this.textoOcupacion(trabajador);

    this.errorMessage = '';
    this.mostrarFormulario = true;
  }

  editarTrabajador(trabajador: Trabajador): void {
    this.modoFormulario = 'EDITAR';
    this.trabajadorSeleccionadoId = trabajador.id;

    this.nuevoTrabajador = this.formularioDesde(trabajador);
    this.ocupacionTexto = this.textoOcupacion(trabajador);
    this.ocupaciones = [];

    this.ingresoOriginal = trabajador.fechaIngreso;
    this.planillasCerradas = [];
    this.trabajadorService.planillasCerradas(trabajador.id).subscribe({
      next: lista => {
        if (this.trabajadorSeleccionadoId === trabajador.id) {
          this.planillasCerradas = lista;
        }
      },
      error: () => this.planillasCerradas = []
    });

    this.errorMessage = '';
    this.mostrarFormulario = true;
  }

  /** Se movió la fecha de ingreso de alguien que ya tiene planillas cerradas: no se recalculan. */
  get avisoIngresoLiquidado(): boolean {
    return this.modoFormulario === 'EDITAR'
      && this.planillasCerradas.length > 0
      && !!this.ingresoOriginal
      && this.nuevoTrabajador.fechaIngreso !== this.ingresoOriginal;
  }

  get textoPlanillasCerradas(): string {
    const nombres = this.planillasCerradas.map(p => p.nombre);
    const n = nombres.length;
    const lista = n <= 3 ? nombres.join(', ') : `${nombres.slice(0, 3).join(', ')} y ${n - 3} más`;
    return `${n} ${n === 1 ? 'planilla cerrada' : 'planillas cerradas'} (${lista})`;
  }

  /** Fecha local de hoy en formato yyyy-MM-dd, para el máximo del campo de nacimiento. */
  get hoyIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /** D.S. 012-92-TR, art. 5. */
  readonly excepcionesDescanso = [
    { codigo: 'DIRECCION', texto: 'Dirección o inspección' },
    { codigo: 'SIN_FISCALIZACION', texto: 'Sin fiscalización inmediata' },
    { codigo: 'FAMILIAR', texto: 'Familiar del empleador' },
    { codigo: 'PARTICIPACION_TARIFA', texto: 'Cobra 30 % o más de la tarifa' }
  ];

  /** D.S. 007-2002-TR, art. 5 y D.S. 008-2002-TR, arts. 10-11. */
  readonly exclusionesJornada = [
    { codigo: 'DIRECCION', texto: 'Dirección (representa al empleador)' },
    { codigo: 'CONFIANZA', texto: 'Confianza sin control de horario' },
    { codigo: 'SIN_FISCALIZACION', texto: 'Sin fiscalización inmediata' },
    { codigo: 'INTERMITENTE', texto: 'Intermitente (espera, vigilancia, custodia)' }
  ];

  textoExclusionJornada(codigo: string | null | undefined): string {
    return this.exclusionesJornada.find(e => e.codigo === codigo)?.texto || 'No (jornada máxima normal)';
  }

  textoExcepcionDescanso(codigo: string | null | undefined): string {
    return this.excepcionesDescanso.find(e => e.codigo === codigo)?.texto || 'No (régimen normal)';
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

    if (!this.nuevoTrabajador.fechaNacimiento) {
      this.errorMessage = 'Ingrese la fecha de nacimiento del trabajador';
      return;
    }

    if (this.nuevoTrabajador.codigoMarcacion && !/^[A-Za-z0-9]{1,20}$/.test(this.nuevoTrabajador.codigoMarcacion.trim())) {
      this.errorMessage = 'El código de marcación solo admite letras y números (máximo 20)';
      return;
    }

    if (this.nuevoTrabajador.fechaNacimiento >= this.hoyIso) {
      this.errorMessage = 'La fecha de nacimiento debe ser anterior a hoy';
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

    if (this.ocupacionTexto.trim() && !this.nuevoTrabajador.ocupacionCodigo) {
      this.errorMessage = 'Elija la ocupación de la lista de SUNAT';
      return;
    }

    this.nuevoTrabajador.nombres = this.formatearTextoNombre(this.nuevoTrabajador.nombres);
    this.nuevoTrabajador.apellidos = this.formatearTextoNombre(this.nuevoTrabajador.apellidos);
    this.nuevoTrabajador.cargo = this.formatearTextoNombre(this.nuevoTrabajador.cargo);
    this.nuevoTrabajador.area = this.formatearTextoNombre(this.nuevoTrabajador.area);

    if (this.avisoIngresoLiquidado && !confirm(
      `Este trabajador ya tiene ${this.textoPlanillasCerradas} calculadas con el ingreso `
      + `${this.formatearFecha(this.ingresoOriginal)}.\n\nCambiar la fecha NO las recalcula: `
      + `solo afecta lo que se calcule desde ahora (CTS, vacaciones, gratificación, liquidación). `
      + `El cambio quedará en la auditoría.\n\n¿Guardar de todas formas?`)) {
      return;
    }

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

  obtenerClaseEstado(estado: string | null | undefined): string {
    if (!estado) return 'status-badge';

    return estado === 'ACTIVO'
      ? 'status-badge active'
      : 'status-badge inactive';
  }
}
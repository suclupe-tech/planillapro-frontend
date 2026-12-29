import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Boleta,
  LineaBoleta,
  FormatoBoleta,
  PeriodoPlanilla,
  avisoDesactualizada,
  PlanillaService,
  ResumenPeriodo,
  ResumenTrabajador,
  ResumenPlame,
  DetallePlanilla
} from '../../core/services/planilla';
import { Concepto, ConceptoService } from '../../core/services/concepto';

type Filtro = 'TODOS' | 'ABIERTO' | 'CERRADO';
type TipoPlanilla = 'MENSUAL' | 'GRATIFICACION' | 'CTS';
type DepositoCts = 'MAYO' | 'NOVIEMBRE';
type Semestre = 'JULIO' | 'DICIEMBRE';

/** Nombre legible del tipo de periodo para la tabla. */
const NOMBRES_TIPO: Record<string, string> = {
  MENSUAL: 'Mensual',
  GRATIFICACION: 'Gratificación',
  CTS: 'CTS',
  LIQUIDACION: 'Liquidación'
};

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

// Roles que pueden crear, calcular y cerrar planillas (el CONTADOR solo consulta).
const ROLES_EDICION = ['SUPER_ADMIN', 'ADMIN_EMPRESA', 'RRHH'];

@Component({
  selector: 'app-planillas',
  standalone: false,
  templateUrl: './planillas.html',
  styleUrl: './planillas.scss',
})
export class Planillas implements OnInit {
  // Lista de periodos
  periodos: PeriodoPlanilla[] = [];
  cargando = false;
  errorCarga = '';
  busqueda = '';
  filtro: Filtro = 'TODOS';

  // Permisos
  readonly puedeEditar = ROLES_EDICION.includes(localStorage.getItem('rolNombre') || '');

  // Modal "Nueva planilla"
  mostrarNuevo = false;
  nuevoTipo: TipoPlanilla = 'MENSUAL';
  nuevoMes = '';           // formato "2026-07" (input type="month"), solo MENSUAL
  nuevoSemestre: Semestre = 'JULIO';
  nuevoDeposito: DepositoCts = 'MAYO';
  nuevoAnio = new Date().getFullYear();
  nuevoAnioCts = new Date().getFullYear();
  nuevoNombre = '';
  guardando = false;
  errorNuevo = '';

  // Detalle de un periodo
  periodoSeleccionado: PeriodoPlanilla | null = null;
  resumen: ResumenPeriodo | null = null;
  cargandoResumen = false;

  // Boleta de un trabajador
  boleta: Boleta | null = null;
  cargandoBoleta = false;

  // Acción en curso (para deshabilitar botones) y avisos
  procesandoId: number | null = null;
  aviso: { tipo: 'ok' | 'error'; texto: string } | null = null;
  private avisoTimer: ReturnType<typeof setTimeout> | null = null;

  // Modal "Bonos y descuentos" de un trabajador (solo planilla mensual abierta)
  trabajadorConceptos: ResumenTrabajador | null = null;
  lineasManuales: DetallePlanilla[] = [];
  conceptosManuales: Concepto[] = [];
  nuevoConceptoId: number | null = null;
  nuevoMonto: number | null = null;
  nuevaObservacion = '';
  editandoLineaId: number | null = null;
  montoEdicion: number | null = null;
  guardandoConcepto = false;
  cargandoLineas = false;
  errorConceptos = '';

  constructor(private planillaService: PlanillaService, private conceptoService: ConceptoService) { }

  ngOnInit(): void {
    this.cargarPeriodos();
  }

  // ---------- Lista ----------

  cargarPeriodos(): void {
    this.cargando = true;
    this.errorCarga = '';

    this.planillaService.listarPeriodos().subscribe({
      next: (periodos) => {
        // Los más recientes primero
        this.periodos = [...periodos].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
        this.cargando = false;
      },
      error: (error) => {
        this.errorCarga = this.mensajeError(error, 'No se pudieron cargar los periodos');
        this.cargando = false;
      }
    });
  }

  get periodosFiltrados(): PeriodoPlanilla[] {
    const texto = this.busqueda.trim().toLowerCase();

    return this.periodos.filter(p => {
      const coincideFiltro = this.filtro === 'TODOS' || p.estado === this.filtro;
      const coincideTexto = !texto
        || p.nombre.toLowerCase().includes(texto)
        || p.tipo.toLowerCase().includes(texto)
        || p.estado.toLowerCase().includes(texto);
      return coincideFiltro && coincideTexto;
    });
  }

  // ---------- Nueva planilla ----------

  abrirNuevo(): void {
    const hoy = new Date();
    this.nuevoTipo = 'MENSUAL';
    this.nuevoMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    // Gratificación sugerida: la próxima que toca pagar.
    this.nuevoAnio = hoy.getFullYear();
    this.nuevoSemestre = hoy.getMonth() < 7 ? 'JULIO' : 'DICIEMBRE';
    // CTS sugerida: el próximo depósito (mayo o noviembre).
    this.nuevoDeposito = hoy.getMonth() >= 4 && hoy.getMonth() <= 10 ? 'NOVIEMBRE' : 'MAYO';
    this.nuevoAnioCts = hoy.getMonth() === 11 ? hoy.getFullYear() + 1 : hoy.getFullYear();
    this.actualizarNombreSugerido();
    this.errorNuevo = '';
    this.mostrarNuevo = true;
  }

  cerrarNuevo(): void {
    this.mostrarNuevo = false;
  }

  cambiarTipo(tipo: TipoPlanilla): void {
    this.nuevoTipo = tipo;
    this.actualizarNombreSugerido();
  }

  /** Propone el nombre: "Planilla Julio 2026" o "Gratificación Diciembre 2026". */
  actualizarNombreSugerido(): void {
    if (this.nuevoTipo === 'CTS') {
      const mes = this.nuevoDeposito === 'MAYO' ? 'Mayo' : 'Noviembre';
      this.nuevoNombre = `CTS ${mes} ${this.nuevoAnioCts}`;
      return;
    }

    if (this.nuevoTipo === 'GRATIFICACION') {
      const mes = this.nuevoSemestre === 'JULIO' ? 'Julio' : 'Diciembre';
      this.nuevoNombre = `Gratificación ${mes} ${this.nuevoAnio}`;
      return;
    }

    const rango = this.rangoDelMes(this.nuevoMes);
    if (rango) {
      this.nuevoNombre = `Planilla ${MESES[rango.mes - 1]} ${rango.anio}`;
    }
  }

  /**
   * Fechas del periodo nuevo. La gratificación de julio cubre enero–junio
   * y la de diciembre cubre julio–diciembre (así lo exige el backend).
   */
  get rangoNuevo(): { inicio: string; fin: string } | null {
    if (this.nuevoTipo === 'CTS') {
      // Depósito de mayo: nov del año anterior – abril. Depósito de noviembre: mayo – octubre.
      const anio = Number(this.nuevoAnioCts);
      if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
        return null;
      }
      return this.nuevoDeposito === 'MAYO'
        ? { inicio: `${anio - 1}-11-01`, fin: `${anio}-04-30` }
        : { inicio: `${anio}-05-01`, fin: `${anio}-10-31` };
    }

    if (this.nuevoTipo === 'GRATIFICACION') {
      const anio = Number(this.nuevoAnio);
      if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
        return null;
      }
      return this.nuevoSemestre === 'JULIO'
        ? { inicio: `${anio}-01-01`, fin: `${anio}-06-30` }
        : { inicio: `${anio}-07-01`, fin: `${anio}-12-31` };
    }

    const rango = this.rangoDelMes(this.nuevoMes);
    return rango ? { inicio: rango.inicio, fin: rango.fin } : null;
  }

  nombreTipo(tipo: string): string {
    return NOMBRES_TIPO[tipo] || tipo;
  }

  guardarNuevo(): void {
    const rango = this.rangoNuevo;

    if (!rango || !this.nuevoNombre.trim()) {
      this.errorNuevo = 'Completa el periodo y el nombre';
      return;
    }

    this.guardando = true;
    this.errorNuevo = '';

    this.planillaService.crearPeriodo({
      empresaId: Number(localStorage.getItem('empresaId')),
      nombre: this.nuevoNombre.trim(),
      tipo: this.nuevoTipo,
      fechaInicio: rango.inicio,
      fechaFin: rango.fin
    }).subscribe({
      next: (periodo) => {
        this.guardando = false;
        this.mostrarNuevo = false;
        this.mostrarAviso('ok', `Se creó "${periodo.nombre}"`);
        this.cargarPeriodos();
      },
      error: (error) => {
        this.guardando = false;
        this.errorNuevo = this.mensajeError(error, 'No se pudo crear la planilla');
      }
    });
  }

  // ---------- Acciones sobre un periodo ----------

  readonly avisoDesactualizada = avisoDesactualizada;

  generar(periodo: PeriodoPlanilla): void {
    this.procesandoId = periodo.id;

    this.planillaService.generar(periodo.id).subscribe({
      next: (resumen) => {
        this.procesandoId = null;
        this.mostrarAviso('ok', `Planilla calculada: ${resumen.cantidadTrabajadores} trabajador(es)`);
        const alDia = { ...periodo, desactualizadaDesde: null, cambiosPendientes: 0, ultimoCambio: null };
        this.periodos = this.periodos.map(p => p.id === periodo.id ? alDia : p);
        this.cargarPeriodos(); // recalcular una mensual puede dejar desactualizadas la gratificación o la CTS
        this.periodoSeleccionado = alDia;
        this.resumen = resumen;
      },
      error: (error) => {
        this.procesandoId = null;
        this.mostrarAviso('error', this.mensajeError(error, 'No se pudo calcular la planilla'));
      }
    });
  }

  cerrar(periodo: PeriodoPlanilla): void {
    const desactualizada = avisoDesactualizada(periodo);
    if (desactualizada) {
      this.mostrarAviso('error', desactualizada);
      return;
    }
    const ok = confirm(
      `¿Cerrar "${periodo.nombre}"?\n\nUna vez cerrada ya no se podrá volver a calcular ni modificar.`
    );
    if (!ok) {
      return;
    }

    this.procesandoId = periodo.id;

    this.planillaService.cerrarPeriodo(periodo.id).subscribe({
      next: () => {
        this.procesandoId = null;
        this.mostrarAviso('ok', `"${periodo.nombre}" quedó cerrada`);
        this.cargarPeriodos();
        if (this.periodoSeleccionado?.id === periodo.id) {
          this.periodoSeleccionado = { ...periodo, estado: 'CERRADO' };
        }
      },
      error: (error) => {
        this.procesandoId = null;
        this.mostrarAviso('error', this.mensajeError(error, 'No se pudo cerrar la planilla'));
      }
    });
  }

  verDetalle(periodo: PeriodoPlanilla): void {
    this.periodoSeleccionado = periodo;
    this.resumen = null;
    this.cargandoResumen = true;

    this.planillaService.resumen(periodo.id).subscribe({
      next: (resumen) => {
        this.resumen = resumen;
        this.cargandoResumen = false;
      },
      error: (error) => {
        this.cargandoResumen = false;
        this.mostrarAviso('error', this.mensajeError(error, 'No se pudo cargar el detalle'));
      }
    });
  }

  cerrarDetalle(): void {
    this.periodoSeleccionado = null;
    this.resumen = null;
  }

  // ---------- Bonos y descuentos (conceptos manuales) ----------

  get puedeEditarConceptos(): boolean {
    return this.puedeEditar && this.periodoSeleccionado?.tipo === 'MENSUAL'
      && this.periodoSeleccionado?.estado === 'ABIERTO';
  }

  abrirConceptos(t: ResumenTrabajador): void {
    this.trabajadorConceptos = t;
    this.lineasManuales = [];
    this.limpiarNuevoConcepto();
    this.editandoLineaId = null;
    this.errorConceptos = '';
    this.cargarLineas();
    if (this.conceptosManuales.length === 0) {
      this.conceptoService.listar().subscribe({
        next: conceptos => this.conceptosManuales = conceptos.filter(c => c.manual && c.estado === 'ACTIVO'
          && (c.tipo === 'INGRESO' || c.tipo === 'DESCUENTO')),
        error: error => this.errorConceptos = this.mensajeError(error, 'No se pudieron cargar los conceptos')
      });
    }
  }

  cerrarConceptos(): void {
    this.trabajadorConceptos = null;
  }

  /** Conceptos que aún no tiene el trabajador en este periodo (no se repiten). */
  conceptosDisponibles(tipo: 'INGRESO' | 'DESCUENTO'): Concepto[] {
    const usados = new Set(this.lineasManuales.map(l => l.conceptoPlanillaId));
    return this.conceptosManuales.filter(c => c.tipo === tipo && !usados.has(c.id));
  }

  get totalManualIngresos(): number {
    return this.lineasManuales.filter(l => l.tipo === 'INGRESO').reduce((s, l) => s + Number(l.monto), 0);
  }

  get totalManualDescuentos(): number {
    return this.lineasManuales.filter(l => l.tipo === 'DESCUENTO').reduce((s, l) => s + Number(l.monto), 0);
  }

  agregarConcepto(): void {
    const t = this.trabajadorConceptos;
    const periodo = this.periodoSeleccionado;
    if (!t || !periodo) {
      return;
    }
    if (!this.nuevoConceptoId) {
      this.errorConceptos = 'Elige un concepto';
      return;
    }
    const monto = Number(this.nuevoMonto);
    if (!monto || monto <= 0) {
      this.errorConceptos = 'El monto debe ser mayor a 0';
      return;
    }
    this.guardandoConcepto = true;
    this.errorConceptos = '';
    this.planillaService.agregarDetalle({
      periodoPlanillaId: periodo.id,
      trabajadorId: t.trabajadorId,
      conceptoPlanillaId: Number(this.nuevoConceptoId),
      monto,
      observacion: this.nuevaObservacion.trim() || undefined
    }).subscribe({
      next: () => {
        this.guardandoConcepto = false;
        this.limpiarNuevoConcepto();
        this.trasCambioConceptos();
      },
      error: error => {
        this.guardandoConcepto = false;
        this.errorConceptos = this.mensajeError(error, 'No se pudo agregar el concepto');
      }
    });
  }

  iniciarEdicion(linea: DetallePlanilla): void {
    this.editandoLineaId = linea.id;
    this.montoEdicion = Number(linea.monto);
  }

  guardarEdicion(linea: DetallePlanilla): void {
    const monto = Number(this.montoEdicion);
    if (!monto || monto <= 0) {
      this.errorConceptos = 'El monto debe ser mayor a 0';
      return;
    }
    this.guardandoConcepto = true;
    this.errorConceptos = '';
    this.planillaService.actualizarDetalle(linea.id, {
      periodoPlanillaId: linea.periodoPlanillaId,
      trabajadorId: linea.trabajadorId,
      conceptoPlanillaId: linea.conceptoPlanillaId,
      monto,
      observacion: linea.observacion || undefined
    }).subscribe({
      next: () => {
        this.guardandoConcepto = false;
        this.editandoLineaId = null;
        this.trasCambioConceptos();
      },
      error: error => {
        this.guardandoConcepto = false;
        this.errorConceptos = this.mensajeError(error, 'No se pudo actualizar el monto');
      }
    });
  }

  eliminarLinea(linea: DetallePlanilla): void {
    if (!confirm(`¿Quitar "${linea.conceptoNombre}" de esta planilla?`)) {
      return;
    }
    this.guardandoConcepto = true;
    this.planillaService.eliminarDetalle(linea.id).subscribe({
      next: () => {
        this.guardandoConcepto = false;
        this.trasCambioConceptos();
      },
      error: error => {
        this.guardandoConcepto = false;
        this.errorConceptos = this.mensajeError(error, 'No se pudo quitar el concepto');
      }
    });
  }

  private cargarLineas(): void {
    const t = this.trabajadorConceptos;
    const periodo = this.periodoSeleccionado;
    if (!t || !periodo) {
      return;
    }
    this.cargandoLineas = true;
    this.planillaService.detalles(periodo.id, t.trabajadorId).subscribe({
      next: lineas => {
        this.lineasManuales = lineas.filter(l => l.conceptoManual);
        this.cargandoLineas = false;
      },
      error: error => {
        this.cargandoLineas = false;
        this.errorConceptos = this.mensajeError(error, 'No se pudieron cargar los conceptos del trabajador');
      }
    });
  }

  /** El backend ya recalculó AFP/ONP y EsSalud: se refrescan las líneas y los totales. */
  private trasCambioConceptos(): void {
    this.cargarLineas();
    const periodo = this.periodoSeleccionado;
    if (!periodo) {
      return;
    }
    this.planillaService.resumen(periodo.id).subscribe({
      next: resumen => {
        this.resumen = resumen;
        const id = this.trabajadorConceptos?.trabajadorId;
        this.trabajadorConceptos = resumen.trabajadores.find(t => t.trabajadorId === id) || this.trabajadorConceptos;
      }
    });
  }

  private limpiarNuevoConcepto(): void {
    this.nuevoConceptoId = null;
    this.nuevoMonto = null;
    this.nuevaObservacion = '';
  }

  // ---------- Boleta ----------

  verBoleta(trabajadorId: number): void {
    if (!this.periodoSeleccionado) {
      return;
    }

    this.cargandoBoleta = true;

    this.planillaService.boleta(this.periodoSeleccionado.id, trabajadorId).subscribe({
      next: (boleta) => {
        this.boleta = boleta;
        this.cargandoBoleta = false;
      },
      error: (error) => {
        this.cargandoBoleta = false;
        this.mostrarAviso('error', this.mensajeError(error, 'No se pudo cargar la boleta'));
      }
    });
  }

  pensionBoleta(b: Boleta): string {
    if (b.sistemaPension === 'AFP') {
      const comision = b.tipoComisionAfp === 'MIXTA' ? 'Mixta' : b.tipoComisionAfp === 'FLUJO' ? 'Flujo' : '';
      const afp = b.afp ? b.afp.charAt(0) + b.afp.slice(1).toLowerCase() : '';
      return ['AFP', afp, comision].filter(Boolean).join(' ');
    }
    return b.sistemaPension || '—';
  }

  /** Cómo se calculó un ingreso (días, horas extra, CTS), si el backend lo explica. */
  detalleCalculo(linea: LineaBoleta): string | null {
    const obs = linea.observacion || '';
    const explica = (linea.conceptoCodigo === 'SUELDO_BASICO' && obs.endsWith(' días'))
      || (linea.conceptoCodigo === 'HORAS_EXTRA' && obs.includes(' h al '))
      || (linea.conceptoCodigo === 'TRABAJO_DESCANSO' && obs.includes(' h en día de descanso'))
      || ((linea.conceptoCodigo === 'CTS' || linea.conceptoCodigo === 'CTS_TRUNCA') && obs.startsWith('Sueldo '))
      || (linea.conceptoCodigo === 'GRATIFICACION_TRUNCA' && obs.includes(' del semestre'))
      || (linea.conceptoCodigo === 'GRATIFICACION' && obs.includes('incluye prom. '))
      || (linea.conceptoCodigo === 'VACACIONES_TRUNCAS' && obs.startsWith('Récord '))
      || (linea.conceptoCodigo === 'VACACIONES_NO_GOZADAS' && obs.includes(' días · '))
      || (linea.conceptoCodigo === 'REMUNERACION_VACACIONAL' && obs.includes(' de vacaciones ('))
      || (linea.conceptoCodigo === 'INDEMNIZACION_VACACIONAL' && obs.includes(' ÷ 30 × '))
      || (linea.conceptoCodigo === 'INDEMNIZACION_DESPIDO' && obs.includes('\nrem. '));
    return explica ? obs.split('\n').join(' · ') : null;
  }

  cerrarBoleta(): void {
    this.boleta = null;
  }

  // ---------- Descargas ----------

  descargarBoletaPdf(trabajadorId: number, formato: FormatoBoleta = 'DIGITAL'): void {
    if (!this.periodoSeleccionado) {
      return;
    }
    const periodoId = this.periodoSeleccionado.id;
    const sufijo = formato === 'DUPLICADO' ? '-duplicado' : '';
    this.guardarArchivo(
      this.planillaService.descargarBoletaPdf(periodoId, trabajadorId, formato),
      `boleta-${periodoId}-${trabajadorId}${sufijo}.pdf`
    );
  }

  descargarPdf(periodo: PeriodoPlanilla): void {
    this.guardarArchivo(
      this.planillaService.descargarReportePdf(periodo.id),
      `${this.nombreArchivo(periodo)}.pdf`
    );
  }

  descargarExcel(periodo: PeriodoPlanilla): void {
    this.guardarArchivo(
      this.planillaService.descargarReporteExcel(periodo.id),
      `${this.nombreArchivo(periodo)}.xlsx`
    );
  }

  // ---------- PLAME ----------

  afpnetPeriodoId: number | null = null;
  plame: ResumenPlame | null = null;
  plamePeriodo: PeriodoPlanilla | null = null;
  cargandoPlame = false;

  abrirPlame(periodo: PeriodoPlanilla): void {
    this.plamePeriodo = periodo;
    this.cargandoPlame = true;
    this.planillaService.resumenPlame(periodo.id).subscribe({
      next: (resumen) => {
        this.plame = resumen;
        this.cargandoPlame = false;
      },
      error: (error) => {
        this.cargandoPlame = false;
        this.plamePeriodo = null;
        this.mostrarAviso('error', this.mensajeError(error, 'No se pudo preparar la exportación a PLAME'));
      }
    });
  }

  cerrarPlame(): void {
    this.plame = null;
    this.plamePeriodo = null;
  }

  descargarPlame(): void {
    if (this.plame && this.plamePeriodo) {
      this.guardarArchivo(this.planillaService.descargarPlame(this.plamePeriodo.id), this.plame.archivoZip);
    }
  }

  // ---------- Ayudas ----------

  private guardarArchivo(descarga: Observable<Blob>, nombre: string): void {
    descarga.subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombre;
        enlace.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.mostrarAviso('error', 'No se pudo descargar el archivo')
    });
  }

  private nombreArchivo(periodo: PeriodoPlanilla): string {
    return periodo.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  /** "2026-07" → primer y último día del mes. */
  private rangoDelMes(valor: string): { anio: number; mes: number; inicio: string; fin: string } | null {
    const partes = /^(\d{4})-(\d{2})$/.exec(valor || '');
    if (!partes) {
      return null;
    }
    const anio = Number(partes[1]);
    const mes = Number(partes[2]);
    const ultimoDia = new Date(anio, mes, 0).getDate();
    const mm = String(mes).padStart(2, '0');
    return { anio, mes, inicio: `${anio}-${mm}-01`, fin: `${anio}-${mm}-${ultimoDia}` };
  }

  private mostrarAviso(tipo: 'ok' | 'error', texto: string): void {
    this.aviso = { tipo, texto };
    if (this.avisoTimer) {
      clearTimeout(this.avisoTimer);
    }
    this.avisoTimer = setTimeout(() => (this.aviso = null), 4500);
  }

  /** Usa el mensaje del backend si viene; si no, uno genérico. */
  private mensajeError(error: HttpErrorResponse, porDefecto: string): string {
    if (error.status === 0) {
      return 'No hay conexión con el servidor';
    }
    if (error.status === 401) {
      return 'Tu sesión expiró. Vuelve a iniciar sesión';
    }
    if (error.status === 403 && error.error?.error !== 'SUSCRIPCION_VENCIDA') {
      return 'No tienes permiso para esta acción';
    }
    return error.error?.message || porDefecto;
  }
}

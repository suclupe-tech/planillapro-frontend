import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, Subscription, debounceTime } from 'rxjs';
import {
  AuditoriaService, CategoriaAuditoria, FiltroAuditoria, OpcionesAuditoria, RegistroAuditoria
} from '../../core/services/auditoria';

interface InfoAccion {
  texto: string;
  icono: string;
  categoria: CategoriaAuditoria;
}

/** Cómo se muestra cada acción (las mismas categorías que CategoriaAuditoria del backend). */
const ACCIONES: Record<string, InfoAccion> = {
  GENERAR_PLANILLA: { texto: 'Calculó la planilla', icono: 'bi-calculator', categoria: 'calculo' },
  CERRAR_PLANILLA: { texto: 'Cerró la planilla', icono: 'bi-lock', categoria: 'calculo' },
  CREAR_DETALLE: { texto: 'Agregó un concepto', icono: 'bi-plus-circle', categoria: 'manual' },
  ACTUALIZAR_DETALLE: { texto: 'Modificó un concepto', icono: 'bi-pencil', categoria: 'manual' },
  ELIMINAR_DETALLE: { texto: 'Eliminó un concepto', icono: 'bi-trash', categoria: 'manual' },
  DESCARGAR_BOLETA_PDF: { texto: 'Descargó una boleta', icono: 'bi-file-earmark-person', categoria: 'descarga' },
  DESCARGAR_REPORTE_PLANILLA_PDF: { texto: 'Descargó el reporte PDF', icono: 'bi-file-earmark-pdf', categoria: 'descarga' },
  DESCARGAR_REPORTE_PLANILLA_EXCEL: { texto: 'Descargó el reporte Excel', icono: 'bi-file-earmark-excel', categoria: 'descarga' },
  CREAR_USUARIO: { texto: 'Creó un usuario', icono: 'bi-person-plus', categoria: 'accesos' },
  ACTUALIZAR_USUARIO: { texto: 'Editó un usuario', icono: 'bi-person', categoria: 'accesos' },
  CAMBIAR_ROL_USUARIO: { texto: 'Cambió un rol', icono: 'bi-person-gear', categoria: 'accesos' },
  DESACTIVAR_USUARIO: { texto: 'Desactivó un usuario', icono: 'bi-person-dash', categoria: 'accesos' },
  ACTIVAR_USUARIO: { texto: 'Reactivó un usuario', icono: 'bi-person-check', categoria: 'accesos' },
  RESTABLECER_PASSWORD: { texto: 'Cambió una contraseña', icono: 'bi-key', categoria: 'accesos' },
  CAMBIAR_MI_PASSWORD: { texto: 'Cambió su propia contraseña', icono: 'bi-key', categoria: 'accesos' },
  CAMBIAR_DATOS_PAGO: { texto: 'Cambió datos de pago de un trabajador', icono: 'bi-cash-coin', categoria: 'trabajadores' },
  DAR_DE_BAJA_TRABAJADOR: { texto: 'Dio de baja a un trabajador', icono: 'bi-person-x', categoria: 'trabajadores' },
  REACTIVAR_TRABAJADOR: { texto: 'Reactivó a un trabajador', icono: 'bi-person-check', categoria: 'trabajadores' },
  CREAR_ASISTENCIA: { texto: 'Registró una asistencia', icono: 'bi-calendar-plus', categoria: 'asistencia' },
  EDITAR_ASISTENCIA: { texto: 'Editó una asistencia', icono: 'bi-calendar-event', categoria: 'asistencia' },
  ELIMINAR_ASISTENCIA: { texto: 'Eliminó una asistencia', icono: 'bi-calendar-x', categoria: 'asistencia' },
  IMPORTAR_ASISTENCIA: { texto: 'Importó asistencias del huellero', icono: 'bi-fingerprint', categoria: 'asistencia' },
  CAMBIAR_HORARIO: { texto: 'Cambió el horario', icono: 'bi-clock-history', categoria: 'asistencia' },
  CANCELAR_HORARIO_PROGRAMADO: { texto: 'Canceló un cambio de horario programado', icono: 'bi-clock', categoria: 'asistencia' },
  AGREGAR_FERIADO: { texto: 'Agregó un feriado', icono: 'bi-calendar-heart', categoria: 'asistencia' },
  QUITAR_FERIADO: { texto: 'Quitó un feriado', icono: 'bi-calendar-minus', categoria: 'asistencia' }
};

const CATEGORIAS: { valor: CategoriaAuditoria | null; texto: string }[] = [
  { valor: null, texto: 'Todo' },
  { valor: 'calculo', texto: 'Cálculos y cierres' },
  { valor: 'manual', texto: 'Ajustes manuales' },
  { valor: 'descarga', texto: 'Descargas' },
  { valor: 'trabajadores', texto: 'Trabajadores y pago' },
  { valor: 'asistencia', texto: 'Asistencia y horario' },
  { valor: 'accesos', texto: 'Usuarios y accesos' }
];

interface Dia {
  fecha: string;
  registros: RegistroAuditoria[];
}

const POR_PAGINA = 40;

@Component({
  selector: 'app-auditoria',
  standalone: false,
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.scss',
})
export class Auditoria implements OnInit, OnDestroy {
  /** "Usuarios y accesos" solo para el administrador (el backend tampoco se los da a RRHH ni CONTADOR). */
  readonly veAccesos = ['ADMIN_EMPRESA', 'SUPER_ADMIN'].includes(localStorage.getItem('rolNombre') || '');
  readonly categorias = CATEGORIAS.filter(c => c.valor !== 'accesos' || this.veAccesos);

  // Filtros (se aplican en el servidor)
  categoria: CategoriaAuditoria | null = null;
  usuarioId: number | null = null;
  periodoId: number | null = null;
  busqueda = '';
  desde = '';
  hasta = '';

  opciones: OpcionesAuditoria | null = null;
  registros: RegistroAuditoria[] = [];
  dias: Dia[] = [];
  total = 0;
  pagina = 0;
  hayMas = false;

  cargando = true;
  cargandoMas = false;
  exportando = false;
  error = '';

  private readonly busquedaCambio = new Subject<void>();
  private suscripciones = new Subscription();
  private consulta?: Subscription;

  constructor(private auditoriaService: AuditoriaService) { }

  ngOnInit(): void {
    // Espera a que la persona deje de escribir para no consultar en cada tecla.
    this.suscripciones.add(this.busquedaCambio.pipe(debounceTime(350)).subscribe(() => this.buscar()));
    this.cargarOpciones();
    this.buscar();
  }

  ngOnDestroy(): void {
    this.suscripciones.unsubscribe();
    this.consulta?.unsubscribe();
  }

  cargarOpciones(): void {
    this.auditoriaService.opciones().subscribe({
      next: (opciones) => this.opciones = opciones,
      error: () => this.opciones = null
    });
  }

  /** Vuelve a la primera página con los filtros actuales. */
  buscar(): void {
    this.consulta?.unsubscribe();
    this.cargando = true;
    this.error = '';
    this.consulta = this.auditoriaService.pagina(this.filtro, 0, POR_PAGINA).subscribe({
      next: (p) => {
        this.registros = p.contenido;
        this.total = p.totalElementos;
        this.pagina = 0;
        this.hayMas = p.hayMas;
        this.agrupar();
        this.cargando = false;
      },
      error: (e: HttpErrorResponse) => {
        this.cargando = false;
        this.error = this.mensajeError(e);
      }
    });
  }

  verMas(): void {
    this.cargandoMas = true;
    this.auditoriaService.pagina(this.filtro, this.pagina + 1, POR_PAGINA).subscribe({
      next: (p) => {
        // Si entraron registros nuevos mientras se leía, se evita repetirlos.
        const vistos = new Set(this.registros.map(r => r.id));
        this.registros = [...this.registros, ...p.contenido.filter(r => !vistos.has(r.id))];
        this.pagina = p.pagina;
        this.hayMas = p.hayMas;
        this.total = p.totalElementos;
        this.agrupar();
        this.cargandoMas = false;
      },
      error: (e: HttpErrorResponse) => {
        this.cargandoMas = false;
        this.error = this.mensajeError(e);
      }
    });
  }

  elegirCategoria(valor: CategoriaAuditoria | null): void {
    this.categoria = valor;
    this.buscar();
  }

  alEscribir(): void {
    this.busquedaCambio.next();
  }

  get hayFiltros(): boolean {
    return !!this.categoria || !!this.usuarioId || !!this.periodoId || !!this.busqueda.trim() || !!this.desde || !!this.hasta;
  }

  get rangoInvalido(): boolean {
    return !!this.desde && !!this.hasta && this.desde > this.hasta;
  }

  limpiar(): void {
    this.categoria = null;
    this.usuarioId = null;
    this.periodoId = null;
    this.busqueda = '';
    this.desde = '';
    this.hasta = '';
    this.buscar();
  }

  cantidad(valor: CategoriaAuditoria | null): number | null {
    if (!this.opciones) {
      return null;
    }
    return valor ? this.opciones.porCategoria[valor] ?? 0 : this.opciones.total;
  }

  info(accion: string): InfoAccion {
    return ACCIONES[accion] || { texto: accion, icono: 'bi-dot', categoria: 'calculo' };
  }

  /** Descarga todo lo filtrado (no solo lo cargado en pantalla) como CSV. */
  exportar(): void {
    this.exportando = true;
    this.auditoriaService.csv(this.filtro).subscribe({
      next: (blob) => {
        this.exportando = false;
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
        enlace.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.exportando = false;
        this.error = 'No se pudo exportar la auditoría';
      }
    });
  }

  /** "Hoy", "Ayer" o "lunes 21 de diciembre de 2026". */
  tituloDia(fecha: string): string {
    const hoy = new Date();
    const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
    if (fecha === local(hoy)) {
      return 'Hoy';
    }
    if (fecha === local(ayer)) {
      return 'Ayer';
    }
    const [a, m, d] = fecha.split('-').map(Number);
    return new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(a, m - 1, d));
  }

  private get filtro(): FiltroAuditoria {
    return {
      categoria: this.categoria,
      usuarioId: this.usuarioId,
      periodoId: this.periodoId,
      q: this.busqueda,
      desde: this.desde || null,
      hasta: this.hasta || null
    };
  }

  private agrupar(): void {
    const dias: Dia[] = [];
    for (const r of this.registros) {
      const fecha = r.fechaHora.slice(0, 10);
      const ultimo = dias[dias.length - 1];
      if (ultimo?.fecha === fecha) {
        ultimo.registros.push(r);
      } else {
        dias.push({ fecha, registros: [r] });
      }
    }
    this.dias = dias;
  }

  private mensajeError(e: HttpErrorResponse): string {
    if (e.status === 0) {
      return 'No hay conexión con el servidor';
    }
    return e.error?.message || 'No se pudo cargar la auditoría';
  }
}

import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuditoriaService, RegistroAuditoria } from '../../core/services/auditoria';

type Categoria = 'calculo' | 'manual' | 'descarga' | 'accesos';

interface InfoAccion {
  texto: string;
  icono: string;
  categoria: Categoria;
}

/** Cómo se muestra cada acción que registra el backend. */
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
  RESTABLECER_PASSWORD: { texto: 'Cambió una contraseña', icono: 'bi-key', categoria: 'accesos' }
};

const CATEGORIAS: { valor: Categoria | 'todas'; texto: string }[] = [
  { valor: 'todas', texto: 'Todo' },
  { valor: 'calculo', texto: 'Cálculos y cierres' },
  { valor: 'manual', texto: 'Ajustes manuales' },
  { valor: 'descarga', texto: 'Descargas' },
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
export class Auditoria implements OnInit {
  readonly categorias = CATEGORIAS;

  registros: RegistroAuditoria[] = [];
  cargando = true;
  error = '';

  categoria: Categoria | 'todas' = 'todas';
  usuario = '';
  periodo = '';
  busqueda = '';
  visibles = POR_PAGINA;

  usuarios: string[] = [];
  periodos: string[] = [];

  constructor(private auditoriaService: AuditoriaService) { }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.auditoriaService.listarEmpresaActual().subscribe({
      next: (registros) => {
        this.registros = registros;
        this.usuarios = [...new Set(registros.map(r => r.usuarioNombreCompleto))].sort();
        this.periodos = [...new Set(registros.map(r => r.periodoNombre).filter((p): p is string => !!p))];
        this.cargando = false;
      },
      error: (e: HttpErrorResponse) => {
        this.cargando = false;
        this.error = e.status === 0 ? 'No hay conexión con el servidor'
          : e.error?.message || 'No se pudo cargar la auditoría';
      }
    });
  }

  info(accion: string): InfoAccion {
    return ACCIONES[accion] || { texto: accion, icono: 'bi-dot', categoria: 'calculo' };
  }

  get filtrados(): RegistroAuditoria[] {
    const texto = this.normalizar(this.busqueda);
    return this.registros.filter(r =>
      (this.categoria === 'todas' || this.info(r.accion).categoria === this.categoria)
      && (!this.usuario || r.usuarioNombreCompleto === this.usuario)
      && (!this.periodo || r.periodoNombre === this.periodo)
      && (!texto || this.normalizar(
        `${r.descripcion} ${r.trabajadorNombreCompleto || ''} ${r.trabajadorDocumento || ''} ${this.info(r.accion).texto}`
      ).includes(texto)));
  }

  /** Los registros visibles agrupados por día, del más reciente al más antiguo. */
  get dias(): Dia[] {
    const dias: Dia[] = [];
    for (const r of this.filtrados.slice(0, this.visibles)) {
      const fecha = r.fechaHora.slice(0, 10);
      const ultimo = dias[dias.length - 1];
      if (ultimo?.fecha === fecha) {
        ultimo.registros.push(r);
      } else {
        dias.push({ fecha, registros: [r] });
      }
    }
    return dias;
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

  cantidad(categoria: Categoria | 'todas'): number {
    return categoria === 'todas' ? this.registros.length
      : this.registros.filter(r => this.info(r.accion).categoria === categoria).length;
  }

  get hayFiltros(): boolean {
    return this.categoria !== 'todas' || !!this.usuario || !!this.periodo || !!this.busqueda;
  }

  limpiar(): void {
    this.categoria = 'todas';
    this.usuario = '';
    this.periodo = '';
    this.busqueda = '';
    this.visibles = POR_PAGINA;
  }

  verMas(): void {
    this.visibles += POR_PAGINA;
  }

  /** Descarga lo filtrado como CSV (se abre en Excel con tildes correctas). */
  exportar(): void {
    const celda = (v: string | null) => `"${(v ?? '').replace(/"/g, '""')}"`;
    const filas = [
      ['Fecha y hora', 'Usuario', 'Email', 'Acción', 'Periodo', 'Trabajador', 'Documento', 'Descripción'],
      ...this.filtrados.map(r => [
        r.fechaHora.replace('T', ' ').slice(0, 19), r.usuarioNombreCompleto, r.usuarioEmail,
        this.info(r.accion).texto, r.periodoNombre, r.trabajadorNombreCompleto, r.trabajadorDocumento, r.descripcion
      ])
    ];
    const csv = '\uFEFF' + filas.map(f => f.map(celda).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
}

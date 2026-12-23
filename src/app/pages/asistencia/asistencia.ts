import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Asistencia as RegistroAsistencia, AsistenciaRequest, AsistenciaService, EstadoAsistencia,
  EstadoFilaZlink, FilaZlink, ImportacionZlink
} from '../../core/services/asistencia';
import { Trabajador, TrabajadorService } from '../../core/services/trabajador';

interface OpcionEstado {
  valor: EstadoAsistencia;
  texto: string;
}

const ESTADOS_CON_HORAS: EstadoAsistencia[] = ['ASISTIO', 'TARDANZA'];

@Component({
  selector: 'app-asistencia',
  standalone: false,
  templateUrl: './asistencia.html',
  styleUrl: './asistencia.scss',
})
export class Asistencia implements OnInit {
  readonly estados: OpcionEstado[] = [
    { valor: 'ASISTIO', texto: 'Asistió' },
    { valor: 'TARDANZA', texto: 'Tardanza' },
    { valor: 'FALTA', texto: 'Falta' },
    { valor: 'PERMISO', texto: 'Permiso' },
    { valor: 'DESCANSO_MEDICO', texto: 'Descanso médico' }
  ];

  // Filtros
  fechaDesde = this.iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  fechaHasta = this.iso(new Date());
  trabajadorFiltro = '';

  registros: RegistroAsistencia[] = [];
  trabajadores: Trabajador[] = [];
  cargando = false;
  error = '';

  // Registro manual
  mostrarFormulario = false;
  editandoId: number | null = null;
  form = this.formularioVacio();
  guardando = false;
  errorFormulario = '';

  // Importación de Zlink
  mostrarImportar = false;
  archivo: File | null = null;
  previa: ImportacionZlink | null = null;
  resultado: ImportacionZlink | null = null;
  procesando = false;
  errorImportar = '';
  filtroFilas: EstadoFilaZlink | '' = '';

  constructor(
    private asistenciaService: AsistenciaService,
    private trabajadorService: TrabajadorService
  ) { }

  ngOnInit(): void {
    this.trabajadorService.obtenerTrabajadoresEmpresaActual().subscribe({
      next: (t) => this.trabajadores = t
        .filter(x => x.estado === 'ACTIVO')
        .sort((a, b) => (a.apellidos + a.nombres).localeCompare(b.apellidos + b.nombres)),
      error: () => this.trabajadores = []
    });
    this.buscar();
  }

  buscar(): void {
    if (!this.fechaDesde || !this.fechaHasta) {
      this.error = 'Indique el rango de fechas';
      return;
    }
    if (this.fechaDesde > this.fechaHasta) {
      this.error = 'La fecha desde no puede ser posterior a la fecha hasta';
      return;
    }
    this.cargando = true;
    this.error = '';
    this.asistenciaService.listar(this.fechaDesde, this.fechaHasta).subscribe({
      next: (r) => {
        this.registros = r;
        this.cargando = false;
      },
      error: (e) => {
        this.error = this.mensaje(e, 'No se pudieron cargar las asistencias');
        this.cargando = false;
      }
    });
  }

  get visibles(): RegistroAsistencia[] {
    return this.trabajadorFiltro
      ? this.registros.filter(r => String(r.trabajadorId) === this.trabajadorFiltro)
      : this.registros;
  }

  get totalHoras(): number {
    return this.visibles.reduce((t, r) => t + Number(r.horasTrabajadas || 0), 0);
  }

  /** Horas en descanso o feriado que se pagan con recargo (sin las compensadas con otro día libre). */
  get totalDescanso(): number {
    return this.visibles
      .filter(r => !r.fechaDescansoSustitutorio && !r.descansoExceptuado)
      .reduce((t, r) => t + Number(r.horasDescanso || 0), 0);
  }

  get totalExtra(): number {
    return this.visibles.filter(r => !r.fueraJornadaMaxima).reduce((t, r) => t + Number(r.horasExtra || 0), 0);
  }

  get sinSalida(): number {
    return this.visibles.filter(r => r.horaEntrada && !r.horaSalida && ESTADOS_CON_HORAS.includes(r.estado)).length;
  }

  textoEstado(estado: string): string {
    return this.estados.find(e => e.valor === estado)?.texto || estado;
  }

  claseEstado(estado: string): string {
    switch (estado) {
      case 'ASISTIO': return 'success';
      case 'TARDANZA': return 'warning';
      case 'FALTA': return 'danger';
      default: return 'info';
    }
  }

  /** "lun 07/12/2026" sin depender del locale de Angular. */
  fecha(iso: string | null, conAnio: boolean): string {
    if (!iso) return '-';
    const [a, m, d] = iso.split('-').map(Number);
    const dia = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][new Date(a, m - 1, d).getDay()];
    const dd = String(d).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return conAnio ? `${dia} ${dd}/${mm}/${a}` : `${dia} ${dd}/${mm}`;
  }

  hora(valor: string | null): string {
    return valor ? valor.substring(0, 5) : '-';
  }

  // ---------- Registro manual ----------

  get conHoras(): boolean {
    return ESTADOS_CON_HORAS.includes(this.form.estado);
  }

  nuevo(): void {
    this.editandoId = null;
    this.form = this.formularioVacio();
    this.errorFormulario = '';
    this.mostrarFormulario = true;
  }

  editar(r: RegistroAsistencia): void {
    this.editandoId = r.id;
    this.form = {
      trabajadorId: String(r.trabajadorId),
      fecha: r.fecha,
      estado: r.estado,
      horaEntrada: r.horaEntrada ? r.horaEntrada.substring(0, 5) : '',
      horaSalida: r.horaSalida ? r.horaSalida.substring(0, 5) : '',
      observacion: r.observacion || '',
      fechaDescansoSustitutorio: r.fechaDescansoSustitutorio || ''
    };
    this.errorFormulario = '';
    this.mostrarFormulario = true;
  }

  cerrarFormulario(): void {
    this.mostrarFormulario = false;
  }

  /** "lunes 09/11 al domingo 15/11" de la semana de la fecha del formulario (D.Leg. 713, art. 3). */
  get semanaDelForm(): string | null {
    const f = this.form?.fecha;
    if (!f || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
    const [y, m, d] = f.split('-').map(Number);
    const dia = new Date(y, m - 1, d);
    const lunes = new Date(dia);
    lunes.setDate(dia.getDate() - ((dia.getDay() + 6) % 7));
    const domingo = new Date(lunes);
    domingo.setDate(lunes.getDate() + 6);
    const dm = (x: Date) => `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}`;
    return `lunes ${dm(lunes)} al domingo ${dm(domingo)}`;
  }

  guardar(): void {
    this.errorFormulario = '';
    const f = this.form;
    if (!f.trabajadorId || !f.fecha || !f.estado) {
      this.errorFormulario = 'Seleccione trabajador, fecha y estado';
      return;
    }
    if (this.conHoras && !f.horaEntrada) {
      this.errorFormulario = 'Ingrese la hora de entrada';
      return;
    }
    if (this.conHoras && f.horaSalida && f.horaSalida <= f.horaEntrada) {
      this.errorFormulario = 'La salida debe ser posterior a la entrada';
      return;
    }
    if (this.conHoras && f.fechaDescansoSustitutorio && f.fechaDescansoSustitutorio === f.fecha) {
      this.errorFormulario = 'El día libre a cambio debe ser distinto del día trabajado';
      return;
    }

    const request: AsistenciaRequest = {
      empresaId: Number(localStorage.getItem('empresaId')),
      trabajadorId: Number(f.trabajadorId),
      fecha: f.fecha,
      estado: f.estado,
      horaEntrada: this.conHoras && f.horaEntrada ? f.horaEntrada : null,
      horaSalida: this.conHoras && f.horaSalida ? f.horaSalida : null,
      observacion: f.observacion.trim() || null,
      fechaDescansoSustitutorio: this.conHoras && f.fechaDescansoSustitutorio ? f.fechaDescansoSustitutorio : null
    };

    this.guardando = true;
    const llamada = this.editandoId
      ? this.asistenciaService.actualizar(this.editandoId, request)
      : this.asistenciaService.crear(request);

    llamada.subscribe({
      next: () => {
        this.guardando = false;
        this.mostrarFormulario = false;
        this.buscar();
      },
      error: (e) => {
        this.guardando = false;
        this.errorFormulario = this.mensaje(e, 'No se pudo guardar la asistencia');
      }
    });
  }

  eliminar(r: RegistroAsistencia): void {
    if (!confirm(`¿Eliminar la asistencia de ${r.trabajadorNombre} del ${r.fecha}?`)) {
      return;
    }
    this.asistenciaService.eliminar(r.id).subscribe({
      next: () => this.buscar(),
      error: (e) => this.error = this.mensaje(e, 'No se pudo eliminar la asistencia')
    });
  }

  // ---------- Importación de Zlink ----------

  abrirImportar(): void {
    this.archivo = null;
    this.previa = null;
    this.resultado = null;
    this.errorImportar = '';
    this.filtroFilas = '';
    this.mostrarImportar = true;
  }

  cerrarImportar(): void {
    this.mostrarImportar = false;
    if (this.resultado) {
      this.buscar();
    }
  }

  elegirArchivo(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0] || null;
    input.value = '';
    this.previa = null;
    this.resultado = null;
    this.errorImportar = '';
    if (!archivo) return;

    if (!archivo.name.toLowerCase().endsWith('.xlsx')) {
      this.errorImportar = 'Sube el archivo Excel (.xlsx) exportado desde Zlink';
      return;
    }
    if (archivo.size > 5 * 1024 * 1024) {
      this.errorImportar = 'El archivo supera 5 MB';
      return;
    }

    this.archivo = archivo;
    this.procesando = true;
    this.asistenciaService.vistaPreviaZlink(archivo).subscribe({
      next: (p) => {
        this.previa = p;
        this.procesando = false;
        this.filtroFilas = '';
      },
      error: (e) => {
        this.errorImportar = this.mensaje(e, 'No se pudo leer el archivo');
        this.procesando = false;
        this.archivo = null;
      }
    });
  }

  get aGuardar(): number {
    return this.previa ? this.previa.nuevas + this.previa.unaMarca : 0;
  }

  get filasVisibles(): FilaZlink[] {
    const filas = this.previa?.filas || [];
    return this.filtroFilas ? filas.filter(f => f.estado === this.filtroFilas) : filas;
  }

  /** Códigos del archivo que no tienen trabajador, con el nombre que trae Zlink. */
  get codigosSinTrabajador(): { codigo: string; nombre: string; filas: number }[] {
    const mapa = new Map<string, { codigo: string; nombre: string; filas: number }>();
    for (const f of this.previa?.filas || []) {
      if (f.estado !== 'SIN_TRABAJADOR') continue;
      const actual = mapa.get(f.codigo) || { codigo: f.codigo, nombre: f.nombreArchivo, filas: 0 };
      actual.filas++;
      mapa.set(f.codigo, actual);
    }
    return [...mapa.values()];
  }

  textoFila(estado: EstadoFilaZlink): string {
    switch (estado) {
      case 'NUEVA': return 'Nueva';
      case 'UNA_MARCA': return 'Una marca';
      case 'YA_REGISTRADA': return 'Ya registrada';
      case 'SIN_TRABAJADOR': return 'Sin trabajador';
      default: return 'Error';
    }
  }

  claseFila(estado: EstadoFilaZlink): string {
    switch (estado) {
      case 'NUEVA': return 'success';
      case 'UNA_MARCA': return 'warning';
      case 'YA_REGISTRADA': return 'info';
      default: return 'danger';
    }
  }

  importar(): void {
    if (!this.archivo || !this.aGuardar) return;
    this.procesando = true;
    this.errorImportar = '';
    this.asistenciaService.importarZlink(this.archivo).subscribe({
      next: (r) => {
        this.resultado = r;
        this.previa = null;
        this.procesando = false;
      },
      error: (e) => {
        this.errorImportar = this.mensaje(e, 'No se pudo importar el archivo');
        this.procesando = false;
      }
    });
  }

  // ---------- Utilidades ----------

  private formularioVacio() {
    return {
      trabajadorId: '',
      fecha: this.iso(new Date()),
      estado: 'ASISTIO' as EstadoAsistencia,
      horaEntrada: '08:00',
      horaSalida: '',
      observacion: '',
      fechaDescansoSustitutorio: ''
    };
  }

  private iso(d: Date): string {
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const dia = d.getDate().toString().padStart(2, '0');
    return `${d.getFullYear()}-${m}-${dia}`;
  }

  private mensaje(e: unknown, defecto: string): string {
    const err = e as HttpErrorResponse;
    if (err?.status === 0) return 'No se pudo conectar con el servidor';
    const m = err?.error?.message || err?.error?.mensaje;
    return typeof m === 'string' && m ? m : defecto;
  }
}

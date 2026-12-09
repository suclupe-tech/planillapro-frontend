import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Concepto, ConceptoService, SolicitudConcepto } from '../../core/services/concepto';

type Filtro = 'TODOS' | 'INGRESO' | 'DESCUENTO' | 'PROPIOS';

// El CONTADOR solo consulta.
const ROLES_EDICION = ['SUPER_ADMIN', 'ADMIN_EMPRESA', 'RRHH'];

@Component({
  selector: 'app-conceptos',
  standalone: false,
  templateUrl: './conceptos.html',
  styleUrl: './conceptos.scss',
})
export class Conceptos implements OnInit {
  conceptos: Concepto[] = [];
  cargando = false;
  errorCarga = '';
  busqueda = '';
  filtro: Filtro = 'TODOS';

  readonly puedeEditar = ROLES_EDICION.includes(localStorage.getItem('rolNombre') || '');

  // Modal crear / editar
  editando: Concepto | null = null;
  mostrarFormulario = false;
  formulario: SolicitudConcepto = this.formularioVacio();
  guardando = false;
  errorFormulario = '';

  procesandoId: number | null = null;
  aviso: { tipo: 'ok' | 'error'; texto: string } | null = null;
  private avisoTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private conceptoService: ConceptoService) { }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.conceptoService.listar().subscribe({
      next: conceptos => {
        this.conceptos = conceptos;
        this.cargando = false;
      },
      error: error => {
        this.errorCarga = this.mensajeError(error, 'No se pudieron cargar los conceptos');
        this.cargando = false;
      }
    });
  }

  get conceptosFiltrados(): Concepto[] {
    const texto = this.busqueda.trim().toLowerCase();
    return this.conceptos
      .filter(c => {
        switch (this.filtro) {
          case 'INGRESO': return c.tipo === 'INGRESO';
          case 'DESCUENTO': return c.tipo === 'DESCUENTO';
          case 'PROPIOS': return c.editable;
          default: return true;
        }
      })
      .filter(c => !texto || c.nombre.toLowerCase().includes(texto) || (c.descripcion || '').toLowerCase().includes(texto))
      // Primero los de la empresa, luego los del sistema.
      .sort((a, b) => Number(b.editable) - Number(a.editable));
  }

  get cantidadPropios(): number {
    return this.conceptos.filter(c => c.editable).length;
  }

  textoTipo(c: Concepto): string {
    return c.tipo === 'INGRESO' ? 'Ingreso' : c.tipo === 'DESCUENTO' ? 'Descuento' : 'Aporte empleador';
  }

  // ---------- Formulario ----------

  abrirNuevo(): void {
    this.editando = null;
    this.formulario = this.formularioVacio();
    this.errorFormulario = '';
    this.mostrarFormulario = true;
  }

  abrirEdicion(c: Concepto): void {
    this.editando = c;
    this.formulario = {
      nombre: c.nombre,
      descripcion: c.descripcion || '',
      tipo: c.tipo === 'DESCUENTO' ? 'DESCUENTO' : 'INGRESO',
      esRemunerativo: c.esRemunerativo,
      esVariable: c.esVariable,
      afectaQuinta: c.afectaQuinta
    };
    this.errorFormulario = '';
    this.mostrarFormulario = true;
  }

  cerrarFormulario(): void {
    this.mostrarFormulario = false;
    this.editando = null;
  }

  cambiarTipo(tipo: 'INGRESO' | 'DESCUENTO'): void {
    if (this.editando) {
      return; // el tipo no se cambia
    }
    this.formulario.tipo = tipo;
    if (tipo === 'DESCUENTO') {
      this.formulario.esRemunerativo = false;
      this.formulario.esVariable = false;
    }
  }

  cambiarRemunerativo(valor: boolean): void {
    this.formulario.esRemunerativo = valor;
    if (!valor) {
      this.formulario.esVariable = false;
    }
  }

  guardar(): void {
    if (!this.formulario.nombre.trim()) {
      this.errorFormulario = 'Escribe un nombre';
      return;
    }
    this.guardando = true;
    this.errorFormulario = '';
    const peticion = this.editando
      ? this.conceptoService.actualizar(this.editando.id, this.formulario)
      : this.conceptoService.crear(this.formulario);

    peticion.subscribe({
      next: c => {
        this.guardando = false;
        this.mostrarFormulario = false;
        this.mostrarAviso('ok', this.editando ? `Se actualizó "${c.nombre}"` : `Se creó "${c.nombre}"`);
        this.editando = null;
        this.cargar();
      },
      error: error => {
        this.guardando = false;
        this.errorFormulario = this.mensajeError(error, 'No se pudo guardar el concepto');
      }
    });
  }

  cambiarEstado(c: Concepto): void {
    const activar = c.estado !== 'ACTIVO';
    this.procesandoId = c.id;
    this.conceptoService.cambiarEstado(c.id, activar).subscribe({
      next: actualizado => {
        this.procesandoId = null;
        c.estado = actualizado.estado;
        this.mostrarAviso('ok', activar ? `"${c.nombre}" está activo` : `"${c.nombre}" ya no se podrá usar en nuevas planillas`);
      },
      error: error => {
        this.procesandoId = null;
        this.mostrarAviso('error', this.mensajeError(error, 'No se pudo cambiar el estado'));
      }
    });
  }

  private formularioVacio(): SolicitudConcepto {
    return { nombre: '', descripcion: '', tipo: 'INGRESO', esRemunerativo: true, esVariable: false, afectaQuinta: true };
  }

  private mostrarAviso(tipo: 'ok' | 'error', texto: string): void {
    this.aviso = { tipo, texto };
    if (this.avisoTimer) {
      clearTimeout(this.avisoTimer);
    }
    this.avisoTimer = setTimeout(() => (this.aviso = null), 4500);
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
}

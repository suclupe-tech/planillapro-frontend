import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { ResumenTRegistro, TrabajadorService } from '../../../core/services/trabajador';
import { guardarBlob } from '../../../core/utils/archivo';
import { formatearTextoNombre } from '../../../core/utils/formato';

/** Modal de exportación al T-Registro de SUNAT: altas y bajas de un mes, o todos los activos. */
@Component({
  selector: 'app-tregistro-modal',
  standalone: false,
  templateUrl: './tregistro-modal.html',
  styleUrl: './tregistro-modal.scss'
})
export class TRegistroModal implements OnInit {
  @Output() cerrar = new EventEmitter<void>();

  readonly formatearTextoNombre = formatearTextoNombre;

  modo: 'MOVIMIENTOS' | 'ACTIVOS' = 'MOVIMIENTOS';
  mes = new Date().toISOString().slice(0, 7);
  resumen: ResumenTRegistro | null = null;
  cargando = false;
  error = '';

  constructor(private trabajadorService: TrabajadorService) { }

  ngOnInit(): void {
    this.consultar();
  }

  private parametros(): [string, number, number] {
    const [anio, mes] = this.mes.split('-').map(Number);
    return [this.modo, anio, mes];
  }

  consultar(): void {
    if (this.modo === 'MOVIMIENTOS' && !this.mes) {
      return;
    }
    this.cargando = true;
    this.error = '';
    this.trabajadorService.resumenTRegistro(...this.parametros()).subscribe({
      next: (resumen) => {
        this.resumen = resumen;
        this.cargando = false;
      },
      error: (error) => {
        this.resumen = null;
        this.error = error.error?.message || 'No se pudo preparar la exportación';
        this.cargando = false;
      }
    });
  }

  descargar(): void {
    const [modo, anio, mes] = this.parametros();
    this.trabajadorService.descargarTRegistro(modo, anio, mes).subscribe({
      next: (blob) => guardarBlob(blob, modo === 'ACTIVOS' ? 'tregistro-activos.zip' : `tregistro-${this.mes}.zip`),
      error: () => this.error = 'No se pudo descargar el archivo'
    });
  }
}

import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { AfpnetService, ResumenAfpnet } from '../../../core/services/afpnet';
import { guardarBlob } from '../../../core/utils/archivo';

/** Modal de la declaración a AFPnet de un mes. Solo muestra el resumen y descarga el archivo. */
@Component({
  selector: 'app-afpnet-modal',
  standalone: false,
  templateUrl: './afpnet-modal.html',
  styleUrl: './afpnet-modal.scss'
})
export class AfpnetModal implements OnInit {
  @Input({ required: true }) periodoId!: number;
  @Output() cerrar = new EventEmitter<void>();

  resumen: ResumenAfpnet | null = null;
  cargando = true;
  error = '';

  constructor(private afpnetService: AfpnetService) { }

  ngOnInit(): void {
    this.afpnetService.resumen(this.periodoId).subscribe({
      next: (resumen) => {
        this.resumen = resumen;
        this.cargando = false;
      },
      error: (e) => {
        this.error = e.error?.message || 'No se pudo preparar la declaración';
        this.cargando = false;
      }
    });
  }

  descargar(): void {
    const resumen = this.resumen;
    if (!resumen) {
      return;
    }
    this.afpnetService.descargar(this.periodoId).subscribe({
      next: (blob) => guardarBlob(blob, resumen.archivo),
      error: () => this.error = 'No se pudo descargar el archivo'
    });
  }

  nombreAfp(afp: string): string {
    return afp.charAt(0) + afp.slice(1).toLowerCase();
  }
}

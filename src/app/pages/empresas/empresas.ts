import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Empresa, EmpresaRequest, EmpresaService, RegimenLaboral } from '../../core/services/empresa';

interface OpcionRegimen {
  valor: RegimenLaboral;
  titulo: string;
  resumen: string;
  detalle: string[];
}

const LOGO_MAX_BYTES = 200 * 1024;
const LOGO_TIPOS = ['image/png', 'image/jpeg'];

@Component({
  selector: 'app-empresas',
  standalone: false,
  templateUrl: './empresas.html',
  styleUrl: './empresas.scss',
})
export class Empresas implements OnInit {
  readonly regimenes: OpcionRegimen[] = [
    {
      valor: 'GENERAL',
      titulo: 'Régimen general',
      resumen: 'Empresas que no están en el REMYPE',
      detalle: ['Gratificación: 1 sueldo', 'Asignación familiar', 'EsSalud 9%']
    },
    {
      valor: 'PEQUENA_EMPRESA',
      titulo: 'Pequeña empresa',
      resumen: 'Inscrita en el REMYPE como pequeña empresa',
      detalle: ['Gratificación: ½ sueldo', 'Sin asignación familiar', 'EsSalud 9%']
    },
    {
      valor: 'MICRO_EMPRESA',
      titulo: 'Microempresa',
      resumen: 'Inscrita en el REMYPE como microempresa',
      detalle: ['Sin gratificaciones', 'Cálculo mensual aún no disponible']
    }
  ];

  // Solo SUPER_ADMIN y ADMIN_EMPRESA pueden ver y editar la empresa (así lo exige el backend).
  readonly puedeEditar = ['SUPER_ADMIN', 'ADMIN_EMPRESA'].includes(localStorage.getItem('rolNombre') || '');

  form: EmpresaRequest = this.formularioVacio();
  private original: EmpresaRequest | null = null;

  cargando = true;
  guardando = false;
  errorCarga = '';
  errorGuardar = '';
  exito = '';

  constructor(private empresaService: EmpresaService) { }

  ngOnInit(): void {
    if (!this.puedeEditar) {
      this.cargando = false;
      return;
    }
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';

    this.empresaService.obtenerEmpresaActual().subscribe({
      next: (empresa) => {
        this.aplicar(empresa);
        this.cargando = false;
      },
      error: (error) => {
        this.errorCarga = this.mensajeError(error, 'No se pudieron cargar los datos de la empresa');
        this.cargando = false;
      }
    });
  }

  /** Hay cambios sin guardar. */
  get hayCambios(): boolean {
    return !!this.original && JSON.stringify(this.form) !== JSON.stringify(this.original);
  }

  /** Cambiar el régimen afecta cómo se calculan las planillas abiertas. */
  get cambioRegimen(): boolean {
    return !!this.original && this.original.regimenLaboral !== this.form.regimenLaboral;
  }

  get iniciales(): string {
    return (this.form.razonSocial || 'E')
      .split(' ')
      .filter(p => p.length > 0)
      .map(p => p.charAt(0))
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  descartar(): void {
    if (this.original) {
      this.form = { ...this.original };
    }
    this.errorGuardar = '';
  }

  guardar(): void {
    this.errorGuardar = '';
    this.exito = '';

    const error = this.validar();
    if (error) {
      this.errorGuardar = error;
      return;
    }

    if (this.cambioRegimen && !confirm(
      'Vas a cambiar el régimen laboral de la empresa.\n\n'
      + 'Las planillas abiertas se calcularán con el nuevo régimen la próxima vez que pulses "Calcular". '
      + 'Las planillas cerradas no cambian.\n\n¿Continuar?'
    )) {
      return;
    }

    this.guardando = true;

    this.empresaService.actualizarEmpresaActual(this.limpiar(this.form)).subscribe({
      next: (empresa) => {
        this.aplicar(empresa);
        this.guardando = false;
        this.exito = 'Datos de la empresa guardados';
        setTimeout(() => (this.exito = ''), 3500);
      },
      error: (err) => {
        this.guardando = false;
        this.errorGuardar = this.mensajeError(err, 'No se pudieron guardar los cambios');
      }
    });
  }

  // ---------- Logo ----------

  elegirLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo

    if (!archivo) {
      return;
    }
    if (!LOGO_TIPOS.includes(archivo.type)) {
      this.errorGuardar = 'El logo debe ser PNG o JPG';
      return;
    }
    if (archivo.size > LOGO_MAX_BYTES) {
      this.errorGuardar = 'El logo no debe superar 200 KB';
      return;
    }

    const lector = new FileReader();
    lector.onload = () => {
      this.form.logo = lector.result as string;
      this.errorGuardar = '';
    };
    lector.readAsDataURL(archivo);
  }

  quitarLogo(): void {
    this.form.logo = null;
  }

  // ---------- Ayudas ----------

  private validar(): string | null {
    const f = this.form;

    if (!f.razonSocial.trim()) {
      return 'La razón social es obligatoria';
    }
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
      return 'El email no tiene un formato válido';
    }
    if (f.representanteNumeroDocumento) {
      const doc = f.representanteNumeroDocumento.trim();
      if (f.representanteTipoDocumento === 'DNI' && !/^\d{8}$/.test(doc)) {
        return 'El DNI del representante debe tener 8 dígitos';
      }
      if (f.representanteTipoDocumento === 'CE' && !/^[A-Za-z0-9]{9,12}$/.test(doc)) {
        return 'El carnet de extranjería del representante debe tener entre 9 y 12 caracteres';
      }
    }
    return null;
  }

  /** Quita espacios y convierte campos vacíos en null antes de enviar. */
  private limpiar(f: EmpresaRequest): EmpresaRequest {
    const texto = (v: string | null) => (v && v.trim() ? v.trim() : null);
    const tieneDocumento = !!texto(f.representanteNumeroDocumento);

    return {
      ...f,
      razonSocial: f.razonSocial.trim(),
      nombreComercial: texto(f.nombreComercial),
      direccion: texto(f.direccion),
      telefono: texto(f.telefono),
      email: texto(f.email),
      representanteLegal: texto(f.representanteLegal),
      representanteTipoDocumento: tieneDocumento ? f.representanteTipoDocumento : null,
      representanteNumeroDocumento: texto(f.representanteNumeroDocumento)
    };
  }

  private aplicar(empresa: Empresa): void {
    this.form = {
      ruc: empresa.ruc,
      razonSocial: empresa.razonSocial,
      nombreComercial: empresa.nombreComercial || '',
      direccion: empresa.direccion || '',
      telefono: empresa.telefono || '',
      email: empresa.email || '',
      regimenLaboral: empresa.regimenLaboral,
      representanteLegal: empresa.representanteLegal || '',
      representanteTipoDocumento: empresa.representanteTipoDocumento || 'DNI',
      representanteNumeroDocumento: empresa.representanteNumeroDocumento || '',
      logo: empresa.logo
    };
    this.original = { ...this.form };
  }

  private formularioVacio(): EmpresaRequest {
    return {
      ruc: '',
      razonSocial: '',
      nombreComercial: '',
      direccion: '',
      telefono: '',
      email: '',
      regimenLaboral: 'GENERAL',
      representanteLegal: '',
      representanteTipoDocumento: 'DNI',
      representanteNumeroDocumento: '',
      logo: null
    };
  }

  private mensajeError(error: HttpErrorResponse, porDefecto: string): string {
    if (error.status === 0) {
      return 'No hay conexión con el servidor';
    }
    if (error.status === 403 && error.error?.error !== 'SUSCRIPCION_VENCIDA') {
      return 'No tienes permiso para ver o editar la empresa';
    }
    return error.error?.message || porDefecto;
  }
}

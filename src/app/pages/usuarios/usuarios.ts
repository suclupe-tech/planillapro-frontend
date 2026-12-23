import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CambiosUsuario, Rol, Usuario, UsuarioService } from '../../core/services/usuario';

interface InfoRol {
  nombre: string;
  titulo: string;
  puede: string;
  icono: string;
}

/** Lo que cada rol puede hacer, igual que en el menú (core/permisos.ts) y el backend. */
const ROLES: InfoRol[] = [
  {
    nombre: 'ADMIN_EMPRESA', titulo: 'Administrador', icono: 'bi-shield-check',
    puede: 'Todo: trabajadores, asistencia, planillas, datos de la empresa y usuarios.'
  },
  {
    nombre: 'RRHH', titulo: 'Recursos humanos', icono: 'bi-people',
    puede: 'Trabajadores, asistencia, vacaciones y cálculo de planillas. No ve usuarios ni datos de la empresa.'
  },
  {
    nombre: 'CONTADOR', titulo: 'Contador', icono: 'bi-calculator',
    puede: 'Consulta planillas, reportes, PLAME y auditoría. No modifica nada ni ve trabajadores.'
  }
];

interface Formulario {
  rolId: number | null;
  nombres: string;
  apellidos: string;
  email: string;
  password: string;
}

@Component({
  selector: 'app-usuarios',
  standalone: false,
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export class Usuarios implements OnInit {
  readonly infoRoles = ROLES;
  readonly miId = Number(localStorage.getItem('usuarioId'));

  usuarios: Usuario[] = [];
  roles: Rol[] = [];
  cargando = true;
  errorCarga = '';
  aviso: { tipo: 'ok' | 'error'; texto: string } | null = null;
  private avisoTimer?: ReturnType<typeof setTimeout>;

  // Alta / edición
  editando: Usuario | null = null;
  mostrarFormulario = false;
  form: Formulario = this.formularioVacio();
  guardando = false;
  errorFormulario = '';

  // Contraseña
  cambiandoClave: Usuario | null = null;
  nuevaClave = '';
  errorClave = '';

  // Activar / desactivar
  confirmando: Usuario | null = null;
  procesando = false;

  constructor(private usuarioService: UsuarioService) { }

  ngOnInit(): void {
    this.cargar();
    this.usuarioService.roles().subscribe({
      next: (roles) => this.roles = roles.filter(r => ROLES.some(i => i.nombre === r.nombre)),
      error: () => this.roles = []
    });
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.usuarioService.listar().subscribe({
      next: (usuarios) => {
        this.usuarios = [...usuarios].sort((a, b) =>
          (a.estado === b.estado ? 0 : a.estado === 'ACTIVO' ? -1 : 1)
          || `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`));
        this.cargando = false;
      },
      error: (e) => {
        this.cargando = false;
        this.errorCarga = this.mensajeError(e, 'No se pudieron cargar los usuarios');
      }
    });
  }

  tituloRol(nombre: string): string {
    return ROLES.find(r => r.nombre === nombre)?.titulo || nombre;
  }

  cantidadPorRol(nombre: string): number {
    return this.usuarios.filter(u => u.rolNombre === nombre && u.estado === 'ACTIVO').length;
  }

  infoRol(nombre: string): string {
    return ROLES.find(r => r.nombre === nombre)?.puede || '';
  }

  esYo(u: Usuario): boolean {
    return u.id === this.miId;
  }

  // ---------- Alta y edición ----------

  abrirNuevo(): void {
    this.editando = null;
    this.form = this.formularioVacio();
    this.form.rolId = this.roles.find(r => r.nombre === 'RRHH')?.id ?? null;
    this.errorFormulario = '';
    this.mostrarFormulario = true;
  }

  abrirEdicion(u: Usuario): void {
    this.editando = u;
    this.form = { rolId: u.rolId, nombres: u.nombres, apellidos: u.apellidos, email: u.email, password: '' };
    this.errorFormulario = '';
    this.mostrarFormulario = true;
  }

  cerrarFormulario(): void {
    if (!this.guardando) {
      this.mostrarFormulario = false;
    }
  }

  guardar(): void {
    const error = this.validar();
    if (error) {
      this.errorFormulario = error;
      return;
    }
    this.guardando = true;
    this.errorFormulario = '';
    const f = this.form;
    const peticion = this.editando
      ? this.usuarioService.actualizar(this.editando.id, { rolId: f.rolId!, nombres: f.nombres, apellidos: f.apellidos } as CambiosUsuario)
      : this.usuarioService.crear({
        empresaId: Number(localStorage.getItem('empresaId')), rolId: f.rolId!,
        nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), email: f.email.trim(), password: f.password
      });

    peticion.subscribe({
      next: (u) => {
        this.guardando = false;
        this.mostrarFormulario = false;
        const nuevo = !this.editando;
        this.usuarios = nuevo ? [...this.usuarios, u] : this.usuarios.map(x => x.id === u.id ? u : x);
        this.mostrarAviso('ok', nuevo
          ? `Se creó el usuario de ${u.nombres}. Ya puede ingresar con ${u.email}`
          : `Se guardaron los cambios de ${u.nombres}`);
      },
      error: (e) => {
        this.guardando = false;
        this.errorFormulario = this.mensajeError(e, 'No se pudo guardar el usuario');
      }
    });
  }

  private validar(): string {
    const f = this.form;
    if (!f.nombres.trim() || !f.apellidos.trim()) {
      return 'Ingresa nombres y apellidos';
    }
    if (!f.rolId) {
      return 'Elige un rol';
    }
    if (!this.editando) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
        return 'Ingresa un email válido';
      }
      if (f.password.length < 10) {
        return 'La contraseña inicial debe tener al menos 10 caracteres';
      }
    }
    return '';
  }

  // ---------- Contraseña ----------

  abrirClave(u: Usuario): void {
    this.cambiandoClave = u;
    this.nuevaClave = '';
    this.errorClave = '';
  }

  guardarClave(): void {
    const u = this.cambiandoClave;
    if (!u) {
      return;
    }
    if (this.nuevaClave.length < 10) {
      this.errorClave = 'La contraseña debe tener al menos 10 caracteres';
      return;
    }
    this.procesando = true;
    this.usuarioService.restablecerPassword(u.id, this.nuevaClave).subscribe({
      next: () => {
        this.procesando = false;
        this.cambiandoClave = null;
        this.mostrarAviso('ok', `Se cambió la contraseña de ${u.nombres}. Entrégasela por un canal seguro`);
      },
      error: (e) => {
        this.procesando = false;
        this.errorClave = this.mensajeError(e, 'No se pudo cambiar la contraseña');
      }
    });
  }

  // ---------- Activar / desactivar ----------

  confirmarEstado(): void {
    const u = this.confirmando;
    if (!u) {
      return;
    }
    const nuevo = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    this.procesando = true;
    this.usuarioService.cambiarEstado(u.id, nuevo).subscribe({
      next: (actualizado) => {
        this.procesando = false;
        this.confirmando = null;
        this.usuarios = this.usuarios.map(x => x.id === actualizado.id ? actualizado : x);
        this.mostrarAviso('ok', nuevo === 'INACTIVO'
          ? `${u.nombres} ya no puede ingresar`
          : `${u.nombres} puede volver a ingresar`);
      },
      error: (e) => {
        this.procesando = false;
        this.confirmando = null;
        this.mostrarAviso('error', this.mensajeError(e, 'No se pudo cambiar el estado'));
      }
    });
  }

  // ---------- Ayudas ----------

  private formularioVacio(): Formulario {
    return { rolId: null, nombres: '', apellidos: '', email: '', password: '' };
  }

  private mensajeError(error: HttpErrorResponse, porDefecto: string): string {
    if (error.status === 0) {
      return 'No hay conexión con el servidor';
    }
    if (error.status === 401) {
      return 'Tu sesión expiró. Vuelve a iniciar sesión';
    }
    if (error.status === 403) {
      return error.error?.message || 'No tienes permiso para esta acción';
    }
    return error.error?.message || porDefecto;
  }

  private mostrarAviso(tipo: 'ok' | 'error', texto: string): void {
    this.aviso = { tipo, texto };
    clearTimeout(this.avisoTimer);
    this.avisoTimer = setTimeout(() => this.aviso = null, 6000);
  }
}

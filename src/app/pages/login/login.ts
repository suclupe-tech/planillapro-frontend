import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { inicioDelRol } from '../../core/permisos';
import { environment } from '../../../environments/environment';
import { Auth } from '../../core/services/auth';
import { ThemeService } from '../../core/services/theme';

interface AccesoDemo {
  email: string;
  password: string;
  /** Operador del SaaS (SUPER_ADMIN), con la misma contraseña. */
  emailPlataforma?: string;
}

/** Mientras se consulta la demo: tras unos segundos sin respuesta se avisa que el servidor está despertando. */
type EstadoDemo = 'consultando' | 'despertando' | 'lista' | 'sin-demo';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login implements OnInit, OnDestroy {
  email = '';
  password = '';

  loading = false;
  errorMessage = '';
  mostrarPassword = false;
  readonly anio = new Date().getFullYear();

  /** Se llegó aquí porque la sesión venció (lo indica el interceptor). */
  sesionExpirada = false;
  /** Pantalla en la que estaba, para volver después de entrar. */
  private volverA: string | null = null;

  demo: AccesoDemo | null = null;
  estadoDemo: EstadoDemo = 'consultando';
  private avisoLento?: ReturnType<typeof setTimeout>;
  private reintento?: ReturnType<typeof setTimeout>;
  private readonly inicioConsulta = Date.now();
  private destruido = false;
  /** Render tarda cerca de un minuto en despertar; pasados 3 minutos se deja de insistir. */
  private static readonly ESPERA_MAXIMA_MS = 180_000;

  constructor(
    private http: HttpClient,
    private authService: Auth,
    private router: Router,
    private route: ActivatedRoute,
    public theme: ThemeService
  ) { }

  /**
   * Solo el backend con perfil demo responde esta ruta; en otro despliegue da 404 y no se muestra nada.
   * La consulta también despierta al servidor gratuito mientras el visitante lee la pantalla.
   * Mientras el servidor arranca (sin respuesta, 502/503/504) se reintenta: el botón solo aparece
   * cuando los datos demo ya están cargados y el login funciona.
   */
  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    this.sesionExpirada = params.get('sesion') === 'expirada';
    const volver = params.get('volver');
    // Solo rutas internas: "/algo", nunca "//otro-sitio" ni una URL completa.
    this.volverA = volver && /^\/(?!\/)/.test(volver) && !volver.startsWith('/login') ? volver : null;

    this.avisoLento = setTimeout(() => {
      if (this.estadoDemo === 'consultando') this.estadoDemo = 'despertando';
    }, 3000);
    this.consultarDemo();
  }

  ngOnDestroy(): void {
    this.destruido = true;
    clearTimeout(this.avisoLento);
    clearTimeout(this.reintento);
  }

  private consultarDemo(): void {
    this.http.get<AccesoDemo>(`${environment.apiUrl}/demo/acceso`).subscribe({
      next: (acceso) => {
        this.demo = acceso;
        this.estadoDemo = 'lista';
        clearTimeout(this.avisoLento);
      },
      error: (error) => {
        const arrancando = [0, 502, 503, 504].includes(error.status);
        if (arrancando && Date.now() - this.inicioConsulta < Login.ESPERA_MAXIMA_MS && !this.destruido) {
          this.reintento = setTimeout(() => this.consultarDemo(), 3000);
          return;
        }
        this.estadoDemo = 'sin-demo';
        clearTimeout(this.avisoLento);
      }
    });
  }

  entrarConDemo(comoOperador = false): void {
    if (!this.demo) return;
    this.email = comoOperador && this.demo.emailPlataforma ? this.demo.emailPlataforma : this.demo.email;
    this.password = this.demo.password;
    this.ingresar();
  }

  ingresar(): void {
    this.errorMessage = '';
    this.sesionExpirada = false;

    if (!this.email || !this.password) {
      this.errorMessage = 'Ingrese email y contraseña';
      return;
    }

    this.loading = true;

    this.authService.login({
      email: this.email,
      password: this.password
    }).subscribe({
      next: (response) => {
        this.authService.guardarSesion(response);
        this.loading = false;
        if (response.debeCambiarPassword) {
          this.router.navigate(['/cambiar-password']);
        } else if (this.volverA) {
          // Si el rol de quien entra no puede ver esa pantalla, el guard lo lleva a su inicio.
          this.router.navigateByUrl(this.volverA);
        } else {
          this.router.navigate([inicioDelRol(response.rolNombre)]);
        }
      },
      error: (error) => {
        this.loading = false;

        if (error.status === 0) {
          this.errorMessage = 'Error de conexión o CORS entre Angular y el backend';
        } else if (error.status === 429) {
          this.errorMessage = error.error?.message || 'Demasiados intentos fallidos. Espera unos minutos';
        } else if (error.status === 401 || error.status === 403) {
          this.errorMessage = 'Credenciales incorrectas';
        } else {
          this.errorMessage = 'Error al iniciar sesión';
        }
      }
    });
  }
}
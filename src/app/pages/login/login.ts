import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Auth } from '../../core/services/auth';
import { ThemeService } from '../../core/services/theme';

interface AccesoDemo {
  email: string;
  password: string;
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

  demo: AccesoDemo | null = null;
  estadoDemo: EstadoDemo = 'consultando';
  private avisoLento?: ReturnType<typeof setTimeout>;

  constructor(
    private http: HttpClient,
    private authService: Auth,
    private router: Router,
    public theme: ThemeService
  ) { }

  /**
   * Solo el backend con perfil demo responde esta ruta; en otro despliegue da 404 y no se muestra nada.
   * La consulta también despierta al servidor gratuito mientras el visitante lee la pantalla.
   */
  ngOnInit(): void {
    this.avisoLento = setTimeout(() => {
      if (this.estadoDemo === 'consultando') this.estadoDemo = 'despertando';
    }, 3000);

    this.http.get<AccesoDemo>(`${environment.apiUrl}/demo/acceso`).subscribe({
      next: (acceso) => {
        this.demo = acceso;
        this.estadoDemo = 'lista';
        clearTimeout(this.avisoLento);
      },
      error: () => {
        this.estadoDemo = 'sin-demo';
        clearTimeout(this.avisoLento);
      }
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.avisoLento);
  }

  entrarConDemo(): void {
    if (!this.demo) return;
    this.email = this.demo.email;
    this.password = this.demo.password;
    this.ingresar();
  }

  ingresar(): void {
    this.errorMessage = '';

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
        this.router.navigate(['/dashboard']);
      },
      error: (error) => {
        console.log('ERROR LOGIN:', error);

        this.loading = false;

        if (error.status === 0) {
          this.errorMessage = 'Error de conexión o CORS entre Angular y el backend';
        } else if (error.status === 401 || error.status === 403) {
          this.errorMessage = 'Credenciales incorrectas';
        } else {
          this.errorMessage = 'Error al iniciar sesión';
        }
      }
    });
  }
}
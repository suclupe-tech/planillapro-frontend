import { Router } from '@angular/router';
import { Component, OnInit } from '@angular/core';
import {
  DashboardService,
  DashboardResumen,
  UltimaPlanilla,
  TotalMensualPlanilla
} from '../../core/services/dashboard';

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit {
  resumen: DashboardResumen = {
    totalPlanillas: 0,
    planillasAbiertas: 0,
    planillasCerradas: 0,
    totalNetoPagar: 0
  };

  ultimasPlanillas: UltimaPlanilla[] = [];

  // Partes de cada barra, de abajo hacia arriba.
  readonly series = [
    { campo: 'netoMensual', nombre: 'Sueldos', clase: 'serie-mensual' },
    { campo: 'netoGratificacion', nombre: 'Gratificación', clase: 'serie-gratificacion' },
    { campo: 'netoCts', nombre: 'CTS', clase: 'serie-cts' },
    { campo: 'netoOtros', nombre: 'Liquidaciones y otros', clase: 'serie-otros' }
  ] as const;
  totalesMensuales: TotalMensualPlanilla[] = [];

  loading = true;
  errorMessage = '';

  constructor(private dashboardService: DashboardService, private router: Router) { }

  ngOnInit(): void {
    // El operador del SaaS no tiene planilla propia: su inicio es el panel de empresas clientes.
    if (localStorage.getItem('rolNombre') === 'SUPER_ADMIN') {
      this.router.navigate(['/plataforma']);
      return;
    }
    this.cargarDashboard();
  }

  cargarDashboard(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService.obtenerResumen().subscribe({
      next: (data) => {
        this.resumen = data;
      },
      error: (error) => {
        console.log('ERROR RESUMEN DASHBOARD:', error);
        this.errorMessage = 'No se pudo cargar el resumen del dashboard';
      }
    });

    this.dashboardService.obtenerUltimasPlanillas().subscribe({
      next: (data) => {
        this.ultimasPlanillas = data;
      },
      error: (error) => {
        console.log('ERROR ULTIMAS PLANILLAS:', error);
      }
    });

    this.dashboardService.obtenerTotalesMensuales().subscribe({
      next: (data) => {
        this.totalesMensuales = data;
        this.loading = false;
      },

      error: (error) => {
        console.log('ERROR TOTALES MENSUALES:', error);
        this.loading = false;
      }
    });
  }

  formatearMoneda(valor: number): string {
    return `S/ ${(valor || 0).toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  // Altura relativa al tope del eje Y, para que la barra coincida con sus marcas.
  calcularAlturaBarra(valor: number): number {
    const tope = this.obtenerMarcasEjeY()[0];

    if (!tope || !valor) {
      return 0;
    }

    return (valor / tope) * 100;
  }

  partesDelMes(item: TotalMensualPlanilla) {
    const total = item.totalNetoPagar || 0;

    return this.series
      .map(serie => ({ ...serie, valor: item[serie.campo] || 0 }))
      .filter(parte => parte.valor > 0)
      .map(parte => ({ ...parte, porcentaje: total ? (parte.valor / total) * 100 : 0 }));
  }

  obtenerMaximoMensual(): number {
    if (!this.totalesMensuales || this.totalesMensuales.length === 0) {
      return 0;
    }

    return Math.max(
      ...this.totalesMensuales.map(item => item.totalNetoPagar || 0)
    );
  }

  obtenerMarcasEjeY(): number[] {
    const maximo = this.obtenerMaximoMensual();

    if (!maximo) {
      return [0];
    }

    const paso = Math.ceil(maximo / 4);

    return [
      paso * 4,
      paso * 3,
      paso * 2,
      paso,
      0
    ];
  }

  formatearNumeroSimple(valor: number): string {
    return new Intl.NumberFormat('es-PE', {
      maximumFractionDigits: 0
    }).format(valor);
  }

  obtenerMes(mes: number): string {
    const meses = [
      'Ene', 'Feb', 'Mar', 'Abr',
      'May', 'Jun', 'Jul', 'Ago',
      'Sep', 'Oct', 'Nov', 'Dic'
    ];

    return meses[mes - 1] || '';
  }
}
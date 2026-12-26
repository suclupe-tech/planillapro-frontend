import { avisoDesactualizada, PeriodoPlanilla } from './planilla';

describe('avisoDesactualizada', () => {
  const base: PeriodoPlanilla = {
    id: 1, empresaId: 1, empresaRazonSocial: 'X', nombre: 'Mensual', tipo: 'MENSUAL',
    fechaInicio: '2026-11-01', fechaFin: '2026-11-30', estado: 'ABIERTO'
  };

  it('no avisa si está al día, cerrada o no hay periodo', () => {
    expect(avisoDesactualizada(base)).toBeNull();
    expect(avisoDesactualizada({ ...base, cambiosPendientes: 0 })).toBeNull();
    expect(avisoDesactualizada({ ...base, estado: 'CERRADO', cambiosPendientes: 2 })).toBeNull();
    expect(avisoDesactualizada(null)).toBeNull();
  });

  it('dice cuántos cambios hubo y cuál fue el último', () => {
    expect(avisoDesactualizada({ ...base, cambiosPendientes: 1, ultimoCambio: 'se editó una asistencia del 10/11/2026' }))
      .toBe('Hubo 1 cambio después de calcular esta planilla (el último: se editó una asistencia del 10/11/2026).'
        + ' Vuelve a calcularla para que pague con los datos actuales; mientras tanto no se puede cerrar.');
    expect(avisoDesactualizada({ ...base, cambiosPendientes: 3 })).toContain('Hubo 3 cambios después');
  });
});

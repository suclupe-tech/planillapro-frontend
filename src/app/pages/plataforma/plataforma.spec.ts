import { Plataforma } from './plataforma';

describe('Plataforma: fechas de pago', () => {
  it('suma meses respetando el fin de mes y el cambio de año', () => {
    expect(Plataforma.sumarMeses('2027-01-15', 1)).toBe('2027-02-15');
    expect(Plataforma.sumarMeses('2027-01-31', 1)).toBe('2027-02-28');
    expect(Plataforma.sumarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(Plataforma.sumarMeses('2027-11-30', 3)).toBe('2028-02-29');
    expect(Plataforma.sumarMeses('2027-03-10', 12)).toBe('2028-03-10');
  });

  it('formatea la fecha como dd/MM/yyyy sin desfase de zona horaria', () => {
    expect(Plataforma.formatear('2027-02-01')).toBe('01/02/2027');
  });
});

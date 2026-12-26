import { HorarioService } from '../../../core/services/horario';
import { HorarioEmpresaComponent, hoyIso } from './horario-empresa';

describe('HorarioEmpresaComponent: desde cuándo rige el cambio', () => {
  let c: HorarioEmpresaComponent;

  beforeEach(() => {
    c = new HorarioEmpresaComponent({} as HorarioService);
    c.personalizado = true;
  });

  it('hoyIso tiene formato aaaa-mm-dd', () => {
    expect(hoyIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('avisa que recalcula si la fecha es pasada', () => {
    c.rigeDesde = '2000-01-03';
    expect(c.avisoVigencia).toContain('Se recalcularán las asistencias registradas desde el 03/01/2000');
  });

  it('avisa que queda programado si la fecha es futura', () => {
    c.rigeDesde = '2999-01-04';
    expect(c.avisoVigencia).toContain('Queda programado');
  });

  it('desde hoy no toca lo anterior', () => {
    c.rigeDesde = c.hoy;
    expect(c.avisoVigencia).toContain('Rige desde hoy');
  });

  it('el primer horario se aplica a lo ya registrado, salvo planillas cerradas', () => {
    c.personalizado = false;
    expect(c.avisoVigencia).toContain('también se aplica a las asistencias ya registradas.');
    c.vigenciaMinima = '2026-11-01';
    expect(c.avisoVigencia).toContain('desde el 01/11/2026 (antes hay planillas cerradas)');
  });
});

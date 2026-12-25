import { formatearFecha, formatearTextoNombre } from './formato';

describe('formato', () => {
  it('formatea la fecha sin correrla un día (sin pasar por Date/UTC)', () => {
    expect(formatearFecha('2026-03-01')).toBe('01/03/2026');
    expect(formatearFecha('2026-12-31T23:59:00')).toBe('31/12/2026');
  });

  it('muestra un guion si no hay fecha', () => {
    expect(formatearFecha(null)).toBe('-');
    expect(formatearFecha(undefined)).toBe('-');
    expect(formatearFecha('')).toBe('-');
  });

  it('normaliza nombres con espacios y mayúsculas', () => {
    expect(formatearTextoNombre('  JUAN   pérez ')).toBe('Juan Pérez');
    expect(formatearTextoNombre(null)).toBe('');
  });
});

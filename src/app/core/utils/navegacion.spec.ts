import { rutaDeRegreso } from './navegacion';

describe('rutaDeRegreso', () => {
  it('acepta rutas internas, con o sin parámetros', () => {
    expect(rutaDeRegreso('/auditoria')).toBe('/auditoria');
    expect(rutaDeRegreso('/planillas?periodo=3')).toBe('/planillas?periodo=3');
  });

  it('rechaza todo lo que podría llevar fuera de la aplicación', () => {
    for (const malo of ['//evil.example.com', '/\\evil.example.com', 'https://evil.example.com',
                        'javascript:alert(1)', 'evil.example.com', '/\tdashboard']) {
      expect(rutaDeRegreso(malo)).withContext(malo).toBeNull();
    }
  });

  it('no vuelve al login ni acepta valores vacíos', () => {
    expect(rutaDeRegreso('/login')).toBeNull();
    expect(rutaDeRegreso('/login?sesion=expirada')).toBeNull();
    expect(rutaDeRegreso('')).toBeNull();
    expect(rutaDeRegreso(null)).toBeNull();
    expect(rutaDeRegreso(undefined)).toBeNull();
  });
});

import { MENU, inicioDelRol, rolActual } from './permisos';

describe('permisos', () => {
  afterEach(() => localStorage.clear());

  const rutasDe = (rol: string) => MENU.filter(o => o.roles.includes(rol)).map(o => o.ruta);

  it('el operador del SaaS empieza en su panel y el resto en el dashboard', () => {
    expect(inicioDelRol('SUPER_ADMIN')).toBe('/plataforma');
    for (const rol of ['ADMIN_EMPRESA', 'RRHH', 'CONTADOR', '']) {
      expect(inicioDelRol(rol)).withContext(rol).toBe('/dashboard');
    }
  });

  it('solo el administrador gestiona usuarios y su empresa', () => {
    expect(rutasDe('ADMIN_EMPRESA')).toContain('/usuarios');
    expect(rutasDe('ADMIN_EMPRESA')).toContain('/empresas');
    for (const rol of ['RRHH', 'CONTADOR', 'SUPER_ADMIN']) {
      expect(rutasDe(rol)).withContext(rol).not.toContain('/usuarios');
      expect(rutasDe(rol)).withContext(rol).not.toContain('/empresas');
    }
  });

  it('el contador no edita trabajadores ni asistencia', () => {
    expect(rutasDe('CONTADOR')).not.toContain('/trabajadores');
    expect(rutasDe('CONTADOR')).not.toContain('/asistencia');
  });

  it('el panel de empresas clientes es solo del operador, y el operador no ve pantallas de empresa', () => {
    expect(MENU.find(o => o.ruta === '/plataforma')?.roles).toEqual(['SUPER_ADMIN']);
    expect(rutasDe('SUPER_ADMIN')).toEqual(['/plataforma']);
  });

  it('el rol actual sale de la sesión guardada', () => {
    expect(rolActual()).toBe('');
    localStorage.setItem('rolNombre', 'RRHH');
    expect(rolActual()).toBe('RRHH');
  });
});

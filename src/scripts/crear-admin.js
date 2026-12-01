import { pathToFileURL } from 'node:url';
import { registrarUsuario } from '../services/authServicio.js';
import { ErrorConflicto } from '../middlewares/errores.js';

export async function crearAdminInicial(
  {
    nombre = process.env.ADMIN_NOMBRE || 'Admin',
    email = process.env.ADMIN_EMAIL || 'admin@turnapp.com',
    password = process.env.ADMIN_PASSWORD || 'Password123',
  } = {},
  dbInstancia
) {
  try {
    const usuario = await registrarUsuario(
      { nombre, email, password, rol: 'admin' },
      dbInstancia
    );
    return { creado: true, usuario };
  } catch (error) {
    if (error instanceof ErrorConflicto) {
      return { creado: false, mensaje: `El usuario administrador '${email}' ya existe` };
    }
    throw error;
  }
}

const esEjecucionDirecta =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (esEjecucionDirecta) {
  const resultado = await crearAdminInicial();
  if (resultado.creado) {
    console.log('Admin creado:', resultado.usuario);
  } else {
    console.log(resultado.mensaje);
  }
}

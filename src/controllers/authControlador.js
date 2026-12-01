import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { extraerTokenBearer } from '../middlewares/auth.js';
import * as authServicio from '../services/authServicio.js';

function esAdminAutenticado(req) {
  const token = extraerTokenBearer(req);
  if (!token) {
    return false;
  }
  try {
    const secret = process.env.JWT_SECRET || config.jwtSecret;
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return payload?.rol === 'admin';
  } catch {
    return false;
  }
}

export async function registrar(req, res, next) {
  try {
    const { nombre, email, password, rol } = req.body;
    const rolSolicitado = rol || 'alumno';

    if (rolSolicitado !== 'alumno' && !esAdminAutenticado(req)) {
      return res.status(403).json({
        error: 'Solo un administrador puede registrar usuarios con rol privilegiado',
        codigo: 'PROHIBIDO',
      });
    }

    const usuario = await authServicio.registrarUsuario({
      nombre,
      email,
      password,
      rol: rolSolicitado,
    });
    return res.status(201).json(usuario);
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const resultado = await authServicio.iniciarSesion({ email, password });
    res.json(resultado);
  } catch (error) {
    next(error);
  }
}

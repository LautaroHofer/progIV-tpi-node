import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/conexion.js';
import { config } from '../config/env.js';
import { ErrorConflicto, ErrorNoAutorizado } from '../middlewares/errores.js';

const COLECCION_USUARIOS = 'usuarios';
const COLECCION_ALUMNOS = 'alumnos';
export const COSTO_BCRYPT = 10;

/**
 * Busca un alumno por email o crea uno nuevo con 0 créditos si no existe.
 * Permite vincular un usuario con rol 'alumno' a su documento en la colección 'alumnos'.
 */
export async function asegurarAlumnoParaUsuario({ nombre, email }, dbInstancia = db) {
  const emailNormalizado = email.toLowerCase().trim();

  const existente = await dbInstancia
    .collection(COLECCION_ALUMNOS)
    .where('email', '==', emailNormalizado)
    .limit(1)
    .get();

  if (!existente.empty) {
    return existente.docs[0].id;
  }

  const nuevoAlumno = {
    nombre: nombre.trim(),
    email: emailNormalizado,
    creditos: 0,
    creadoEn: new Date().toISOString(),
  };

  const docRef = await dbInstancia.collection(COLECCION_ALUMNOS).add(nuevoAlumno);
  return docRef.id;
}

// Registrar un usuario nuevo guardando la contraseña hasheada con bcryptjs
export async function registrarUsuario(
  { nombre, email, password, rol = 'alumno' },
  dbInstancia = db
) {
  const emailNormalizado = email.toLowerCase().trim();

  const existente = await dbInstancia
    .collection(COLECCION_USUARIOS)
    .where('email', '==', emailNormalizado)
    .limit(1)
    .get();

  if (!existente.empty) {
    throw new ErrorConflicto('Ya existe un usuario registrado con ese email');
  }

  const passwordHash = await bcrypt.hash(password, COSTO_BCRYPT);
  const alumnoId =
    rol === 'alumno'
      ? await asegurarAlumnoParaUsuario({ nombre, email: emailNormalizado }, dbInstancia)
      : undefined;

  const nuevoUsuario = {
    nombre: nombre.trim(),
    email: emailNormalizado,
    rol,
    passwordHash,
    creadoEn: new Date().toISOString(),
    ...(alumnoId ? { alumnoId } : {}),
  };

  const docRef = await dbInstancia.collection(COLECCION_USUARIOS).add(nuevoUsuario);

  return {
    id: docRef.id,
    nombre: nuevoUsuario.nombre,
    email: nuevoUsuario.email,
    rol: nuevoUsuario.rol,
    creadoEn: nuevoUsuario.creadoEn,
    ...(alumnoId ? { alumnoId } : {}),
  };
}

// Validar credenciales y devolver un token JWT HS256
export async function iniciarSesion({ email, password }, dbInstancia = db) {
  const emailNormalizado = email.toLowerCase().trim();

  const snapshot = await dbInstancia
    .collection(COLECCION_USUARIOS)
    .where('email', '==', emailNormalizado)
    .limit(1)
    .get();

  if (snapshot.empty) {
    throw new ErrorNoAutorizado('Credenciales inválidas');
  }

  const doc = snapshot.docs[0];
  const usuario = doc.data();

  const coincide = await bcrypt.compare(password, usuario.passwordHash);
  if (!coincide) {
    throw new ErrorNoAutorizado('Credenciales inválidas');
  }

  let alumnoId = usuario.alumnoId;
  if (!alumnoId && usuario.rol === 'alumno') {
    alumnoId = await asegurarAlumnoParaUsuario(
      { nombre: usuario.nombre || emailNormalizado, email: emailNormalizado },
      dbInstancia
    );
    await doc.ref.update({ alumnoId });
  }

  const payload = {
    sub: doc.id,
    email: usuario.email,
    rol: usuario.rol,
    ...(alumnoId ? { alumnoId } : {}),
  };

  const secret = process.env.JWT_SECRET || config.jwtSecret;
  const token = jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: '2h' });

  return {
    token,
    usuario: {
      id: doc.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      ...(alumnoId ? { alumnoId } : {}),
    },
  };
}

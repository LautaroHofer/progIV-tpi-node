import { db } from "../db/conexion.js";
import { ErrorConflicto, ErrorNoEncontrado } from "../middlewares/errores.js";

const COLECCION_PROFESORES = "profesores";

// Crear un nuevo profesor, validación de unicidad de email
export async function crearProfesor({ nombre, email }, dbInyectado = db) {
  const emailNormalizado = email.toLowerCase().trim();

  // verificar que el email no se repita
  const existente = await dbInyectado
    .collection(COLECCION_PROFESORES)
    .where("email", "==", emailNormalizado)
    .limit(1)
    .get();

  if (!existente.empty) {
    throw new ErrorConflicto("Ya existe un profesor registrado con ese email");
  }

  const nuevoProfesor = {
    nombre: nombre.trim(),
    email: emailNormalizado,
    creadoEn: new Date().toISOString(),
  };

  const docRef = await dbInyectado.collection(COLECCION_PROFESORES).add(nuevoProfesor);
  return { id: docRef.id, ...nuevoProfesor };
}

// Listar profesores en bbdd
export async function listarProfesores(dbInyectado = db) {
  const snapshot = await dbInyectado.collection(COLECCION_PROFESORES).get();
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
}

// Obtener un profesor por ID
export async function obtenerProfesorPorId(id, dbInyectado = db) {
  const doc = await dbInyectado.collection(COLECCION_PROFESORES).doc(id).get();
  if (!doc.exists) {
    throw new ErrorNoEncontrado("Profesor no encontrado");
  }
  return { id: doc.id, ...doc.data() };
}

// Actualizar datos de profesor existente (valida unicidad de email)
export async function actualizarProfesor(id, { nombre, email }, dbInyectado = db) {
  const docRef = dbInyectado.collection(COLECCION_PROFESORES).doc(id);
  const doc = await docRef.get();

  if (!doc.exists) {
    throw new ErrorNoEncontrado("Profesor no encontrado");
  }

  const emailNormalizado = email.toLowerCase().trim();
  if (doc.data().email !== emailNormalizado) {
    const ocupado = await dbInyectado
      .collection(COLECCION_PROFESORES)
      .where("email", "==", emailNormalizado)
      .limit(1)
      .get();

    if (!ocupado.empty && ocupado.docs[0].id !== id) {
      throw new ErrorConflicto("El nuevo email ya está en uso por otro profesor");
    }
  }

  const datosActualizados = {
    nombre: nombre.trim(),
    email: emailNormalizado,
    actualizadoEn: new Date().toISOString(),
  };

  await docRef.update(datosActualizados);
  return { id, ...doc.data(), ...datosActualizados };
}

// Eliminar profesor por ID
export async function eliminarProfesor(id, dbInyectado = db) {
  const docRef = dbInyectado.collection(COLECCION_PROFESORES).doc(id);
  const doc = await docRef.get();

  if (!doc.exists) {
    throw new ErrorNoEncontrado("Profesor no encontrado");
  }

  await docRef.delete();
  return { mensaje: "Profesor eliminado correctamente" };
}

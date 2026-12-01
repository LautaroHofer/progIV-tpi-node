import express from 'express';
import { validarEsquema } from '../middlewares/validacion.js';
import { requiereAuth, requiereRol, requierePropietarioORol } from '../middlewares/auth.js';
import {
  crearAlumno,
  listarAlumnos,
  obtenerAlumno,
  actualizarAlumno,
  eliminarAlumno,
} from '../controllers/alumnoControlador.js';

const router = express.Router();

router.post('/', requiereAuth, requiereRol(['admin', 'recepcionista']), validarEsquema('alumno'), crearAlumno);
router.get('/', requiereAuth, requiereRol(['admin', 'recepcionista']), listarAlumnos);
router.get('/:id', requiereAuth, requierePropietarioORol('id'), obtenerAlumno);
router.put('/:id', requiereAuth, requierePropietarioORol('id'), validarEsquema('alumno'), actualizarAlumno);
router.delete('/:id', requiereAuth, requiereRol(['admin']), eliminarAlumno);

export default router;

import express from 'express';
import { validarEsquema } from '../middlewares/validacion.js';
import { requiereAuth, requiereRol } from '../middlewares/auth.js';
import {
  crearProfesor,
  listarProfesores,
  obtenerProfesor,
  actualizarProfesor,
  eliminarProfesor,
} from '../controllers/profesorControlador.js';

const router = express.Router();

router.post('/', requiereAuth, requiereRol(['admin']), validarEsquema('profesor'), crearProfesor);
router.get('/', listarProfesores);
router.get('/:id', obtenerProfesor);
router.put('/:id', requiereAuth, requiereRol(['admin']), validarEsquema('profesor'), actualizarProfesor);
router.delete('/:id', requiereAuth, requiereRol(['admin']), eliminarProfesor);

export default router;

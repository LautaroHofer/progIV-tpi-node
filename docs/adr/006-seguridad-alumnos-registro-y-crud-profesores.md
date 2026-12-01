# ADR 006: Protección de `/api/alumnos`, registro privilegiado y CRUD completo de Profesores

## Estado
Aceptado

## Qué se cambió
- Se implementaron `actualizarProfesor` y `eliminarProfesor` en `src/services/profesorServicio.js`, `src/controllers/profesorControlador.js` y `src/routes/rutasProfesores.js` (`PUT /:id` y `DELETE /:id` protegidos con `requiereAuth` + `requiereRol(['admin'])`).
- Se protegieron todas las rutas de `src/routes/rutasAlumnos.js` con `requiereAuth`, `requiereRol` (`admin`/`recepcionista` para alta, listado y baja) y `requierePropietarioORol('id')` para `GET /:id` y `PUT /:id`.
- Se restringió `POST /api/auth/register` en `src/controllers/authControlador.js` para que la creación de usuarios con rol distinto a `'alumno'` requiera un JWT válido de `'admin'`.
- Se actualizó la versión de la API a `1.2.0` y se agregaron los requests en `bruno/Profesores/` y `bruno/Alumnos/`.

## Por qué
`src/routes/rutasAlumnos.js` estaba completamente abierto al público, `src/routes/rutasProfesores.js` tenía incompletos `PUT` y `DELETE` respecto a `docs/api.md`, y `POST /api/auth/register` permitía auto-registrarse con rol `'admin'` o `'recepcionista'` sin autenticación previa (riesgo de escalamiento de privilegios).

## Qué se agregó y qué se quitó
- **Se agregó:**
  - `PUT /api/profesores/:id` y `DELETE /api/profesores/:id` con tests unitarios en `tests/dominio/profesorServicio.test.js`.
  - Middlewares de autenticación, roles y anti-IDOR en `rutasAlumnos.js`.
  - Validación de token `admin` en `authControlador.registrar` cuando se solicita un rol privilegiado, con tests HTTP en `tests/seguridad/idor.test.js`.
  - Colección `bruno/Profesores/` y autenticación Bearer en `bruno/Alumnos/`.
- **Se quitó:**
  - El acceso público sin token a `/api/alumnos/*` y la asignación libre de roles privilegiados en `/api/auth/register`.

## Pros y contras
- **Pros:**
  - Cierra vectores de IDOR, exposición de datos de alumnos y escalamiento de privilegios en el registro.
  - Completa el CRUD de profesores alineado con `docs/api.md`.
- **Contras:**
  - Los clientes/colecciones de Bruno que consumen `/api/alumnos` deben enviar ahora un token JWT válido.

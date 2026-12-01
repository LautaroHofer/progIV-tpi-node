# ADR 005: Vínculo entre `usuarios` (`sub`) y `alumnos` (`alumnoId`) en el JWT

## Estado
Aceptado

## Qué se cambió
- Se agregó `asegurarAlumnoParaUsuario()` en `src/services/authServicio.js` para buscar o crear el documento correspondiente en `alumnos` por email normalizado.
- `registrarUsuario()` ahora vincula `alumnoId` al crear usuarios con `rol === 'alumno'` y lo guarda en `usuarios`.
- `iniciarSesion()` ahora incluye `alumnoId` en el payload del JWT `HS256` y en el objeto `usuario` de respuesta (resolviendo y persistiendo `alumnoId` también para usuarios `alumno` existentes que no lo tuvieran).

## Por qué
`authServicio.iniciarSesion()` emitía el JWT únicamente con `{ sub: doc.id, email, rol }`, donde `sub` corresponde al ID de la colección `usuarios`, mientras que `creditoServicio.js` y el middleware anti-IDOR `requierePropietarioORol('alumnoId')` operan con el ID de la colección `alumnos`. Sin `alumnoId` en el JWT, un alumno autenticado recibía `403` o `404` al consultar o descontar/devolver sus propios créditos desde el frontend o a través de `progIV-tpi-python`.

## Qué se agregó y qué se quitó
- **Se agregó:**
  - Función `asegurarAlumnoParaUsuario()` en `src/services/authServicio.js` (con inyección opcional `dbInstancia` para testabilidad unitaria).
  - Claim `alumnoId` en el JWT y propiedad `alumnoId` en el documento de `usuarios` cuando `rol === 'alumno'`.
  - Tests unitarios en `tests/seguridad/auth.test.js` cubriendo creación, reutilización de alumno existente y backfill en login.
- **Se quitó:**
  - No se eliminaron endpoints ni campos existentes; el cambio es retrocompatible.

## Pros y contras
- **Pros:**
  - `requierePropietarioORol('alumnoId')` (`usuario.alumnoId || usuario.sub`) funciona inmediatamente sin cambios en los middlewares ni en `progIV-tpi-python`.
  - Evita duplicar alumnos si primero se dio de alta por `POST /api/alumnos` y luego se registró en `/api/auth/register`.
- **Contras:**
  - `registrarUsuario` para `rol === 'alumno'` realiza una lectura (y eventual escritura) adicional en la colección `alumnos`.

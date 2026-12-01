# ADR 007: Script dedicado e idempotente para crear el administrador inicial

## Estado
Aceptado

## Qué se cambió
- Se creó `src/scripts/crear-admin.js` exportando `crearAdminInicial()` con ejecución automática al invocarlo por CLI.
- Se agregó el script `"seed:admin": "node src/scripts/crear-admin.js"` en `package.json` y se actualizó la versión a `1.2.1`.
- Se actualizaron las instrucciones del `README.md` para usar `docker compose exec api npm run seed:admin`.
- Se agregó el test unitario correspondiente en `tests/seguridad/auth.test.js`.

## Por qué
Ejecutar un comando inline `node -e "import(...)"` desde PowerShell, Git Bash o terminales distintas suele fallar por diferencias en el escapado de comillas. Un archivo de script dedicado es portable, legible, idempotente (maneja `ErrorConflicto` si el admin ya existe) y parametrizable por variables de entorno (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE`).

## Qué se agregó y qué se quitó
- **Se agregó:** `src/scripts/crear-admin.js`, script `seed:admin` en `package.json` y test unitario en `tests/seguridad/auth.test.js`.
- **Se quitó:** El comando inline `node -e` del `README.md`.

## Pros y contras
- **Pros:** Comando corto, portable entre Windows/macOS/Linux e idempotente.
- **Contras:** Ninguno relevante; requiere que el contenedor `api` o Firestore Emulator esté levantado al ejecutarlo.

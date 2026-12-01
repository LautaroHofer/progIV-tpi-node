# TP Programación IV - Backend Node.js (Usuarios y Salones)

API en Node.js con Express encargada del módulo de **Usuarios y Salones** (autenticación JWT, sucursales, salas, profesores, alumnos, planes y créditos) para el sistema de gestión de turnos de pilates y bienestar.

El módulo de **Horarios, Turnos y Lista de Espera** corre en paralelo en el repositorio de Python (`progIV-tpi-python`), conectado por red interna de Docker.

## Integrantes (Grupo 1 - Comisión 2)
- Lautaro Hofer
- Erick Vicentin
- Santiago Nickisch

---

## 1. Requisitos previos

Para levantar todo el entorno completo (ambas APIs + Emulador de Firestore + MongoDB) solo hace falta instalar Git y Docker:

- **Git:** Descargar desde [git-scm.com/downloads](https://git-scm.com/downloads) (en Windows incluye **Git Bash**, útil para correr los mismos comandos que en Linux/macOS).
- **Docker y Docker Compose v2:**
  - **Windows:** Instalar [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/) (con backend WSL 2 habilitado) y abrirlo antes de correr los comandos. Se recomienda usar PowerShell o Git Bash.
  - **macOS:** Instalar [Docker Desktop para Mac](https://docs.docker.com/desktop/setup/install/mac-install/) y verificar que esté abierto (ícono en la barra superior).
  - **Linux:** Instalar [Docker Engine](https://docs.docker.com/engine/install/) y el plugin `docker-compose-plugin`, con el daemon activo (`sudo systemctl start docker`).
- **Node.js 22 LTS** *(opcional, descargar de [nodejs.org](https://nodejs.org/) solo si querés correr `npm test` o `npm run lint` fuera de Docker).*
- **Bruno** *(opcional, descargar de [usebruno.com/downloads](https://www.usebruno.com/downloads) para importar la colección `bruno/` y probar los endpoints con interfaz gráfica).*

---

## 2. Clonado de los repositorios

Como ambas APIs interactúan entre sí, conviene clonar los dos repositorios dentro de una misma carpeta padre:

```bash
mkdir tpi-prog4
cd tpi-prog4

git clone https://github.com/LautaroHofer/progIV-tpi-node.git
git clone https://github.com/LautaroHofer/progIV-tpi-python.git
```

---

## 3. Configuración de variables de entorno

Estando dentro de `tpi-prog4`, copiar el archivo `.env.example` a `.env` en **ambos** repositorios:

**macOS / Linux / Git Bash:**
```bash
cp progIV-tpi-node/.env.example progIV-tpi-node/.env
cp progIV-tpi-python/.env.example progIV-tpi-python/.env
```

**Windows (PowerShell):**
```powershell
Copy-Item progIV-tpi-node\.env.example progIV-tpi-node\.env
Copy-Item progIV-tpi-python\.env.example progIV-tpi-python\.env
```

> **Importante sobre `JWT_SECRET`:** El `docker-compose.yml` de ambos repositorios ya trae un secreto por defecto (`cambiar_en_produccion`) para pruebas locales con el emulador. Si lo cambiás en `.env`, asegurate de poner **exactamente el mismo `JWT_SECRET`** en `progIV-tpi-node` y `progIV-tpi-python` para que los tokens emitidos por Node sean validados correctamente por Python.

---

## 4. Cómo levantar todo el sistema con Docker Compose

### Paso 1: Crear la red compartida (una sola vez)
Desde cualquier carpeta, crear la red externa que conecta ambos contenedores:

```bash
docker network create turnapp_net
```

### Paso 2: Levantar el backend Node.js + Emulador de Firestore
Desde la carpeta `progIV-tpi-node` (si estás en `tpi-prog4`, hacé `cd progIV-tpi-node`):

```bash
cd progIV-tpi-node
docker compose up -d --build
```

Esto levanta:
- Emulador de Cloud Firestore en el puerto `8080`.
- API de Node.js en `http://localhost:3000` (y accesible como `http://node:3000` dentro de la red Docker).

### Paso 3: Levantar el backend Python + MongoDB
Pasar a la carpeta `progIV-tpi-python` y levantar su stack:

```bash
cd ../progIV-tpi-python
docker compose up -d --build
```

Esto levanta:
- MongoDB en el puerto `27017`.
- API de Django en `http://localhost:8000` (y accesible como `http://python:8000` dentro de la red Docker).

### Paso 4: Verificar que ambos servicios respondan
Abrir en el navegador o consultar con `curl`:
- Node: `http://localhost:3000/health` (debe devolver `{"estado":"ok","servicio":"api-node-usuarios-salones"}`)
- Python: `http://localhost:8000/health` (debe devolver `{"estado":"ok","servicio":"api-python-horarios-turnos",...}`)

### Comandos útiles de Docker
- Ver logs en tiempo real: `docker compose logs -f api`
- Detener y limpiar contenedores (en cada carpeta): `docker compose down`

---

## 5. Creación del usuario administrador inicial

Por seguridad, el endpoint público `POST /api/auth/register` solo permite registrar usuarios con rol `alumno`. Para crear usuarios `recepcionista`, `profesor` o `admin` desde la API es necesario estar autenticado con un token de `admin`.

Con el stack de Node levantado, volvé a la carpeta `progIV-tpi-node` y creá el primer usuario administrador en el emulador ejecutando:

```bash
cd ../progIV-tpi-node
docker compose exec api node -e "import('./src/services/authServicio.js').then(m => m.registrarUsuario({ nombre: 'Admin', email: 'admin@turnapp.com', password: 'Password123', rol: 'admin' })).then(u => console.log('Admin creado:', u))"
```

Luego podés iniciar sesión en `POST http://localhost:3000/api/auth/login` con ese email y contraseña para obtener el token JWT.

---

## 6. Ejecución de lint y tests (local, con Node 22)

Desde la carpeta `progIV-tpi-node`:

```bash
npm install
npm run lint
npm test
```

Si querés correr los tests de integración contra el emulador de Firestore levantado en Docker:

**macOS / Linux:**
```bash
FIRESTORE_EMULATOR_HOST=localhost:8080 FB_PROJECT_ID=demo-tp-prog4 JWT_SECRET=cambiar_en_produccion npm test
```

**Windows (PowerShell):**
```powershell
$env:FIRESTORE_EMULATOR_HOST="localhost:8080"; $env:FB_PROJECT_ID="demo-tp-prog4"; $env:JWT_SECRET="cambiar_en_produccion"; npm test
```

---

## 7. Endpoints principales (Módulo Usuarios y Salones)

La colección lista para importar y probar se encuentra en `bruno/`.

### Salud y Auth
- `GET /health` y `GET /ready`
- `POST /api/auth/register` (público para `alumno`; requiere `admin` para otros roles)
- `POST /api/auth/login`

### Sucursales, Salas, Profesores y Planes
- `GET /api/sucursales`, `GET /api/sucursales/:id`, `POST /api/sucursales`, `PUT /api/sucursales/:id`, `DELETE /api/sucursales/:id`
- `GET /api/salas`, `GET /api/salas/:id`, `POST /api/salas`, `PUT /api/salas/:id`, `DELETE /api/salas/:id`
- `GET /api/profesores`, `GET /api/profesores/:id`, `POST /api/profesores`, `PUT /api/profesores/:id`, `DELETE /api/profesores/:id`
- `GET /api/planes`, `GET /api/planes/:id`, `POST /api/planes`, `PUT /api/planes/:id`, `DELETE /api/planes/:id`

### Alumnos y Créditos
- `POST /api/alumnos`, `GET /api/alumnos`, `GET /api/alumnos/:id`, `PUT /api/alumnos/:id`, `DELETE /api/alumnos/:id`
- `GET /api/creditos/:alumnoId`, `GET /api/creditos/:alumnoId/historial`
- `POST /api/creditos/:alumnoId/agregar`
- `POST /api/creditos/:alumnoId/descontar` (requiere header `Idempotency-Key`)
- `POST /api/creditos/:alumnoId/devolver` (requiere header `Idempotency-Key`)

## Documentación adicional
- `docs/guia-pruebas.md` — Guía paso a paso para probar la app y la integración entre Node y Python
- `docs/api.md` — Especificación de endpoints
- `docs/adr/` — Decisiones de arquitectura
- `docs/modelo.md` — Modelo de dominio
- `docs/mediciones.md` — Informe de medición

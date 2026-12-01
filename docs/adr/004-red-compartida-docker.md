# ADR 004: Red compartida en Docker Compose y alineación de variables entre APIs

## Estado
Aceptado

## Qué se cambió
- Se agregó una red externa compartida (`turnapp_net`) en `docker-compose.yml` con el alias de red `node` para el servicio `api` de Node.js.
- Se creó el `Dockerfile` faltante para `progIV-tpi-node` (`node:22-alpine`).
- Se alineó el valor por defecto de `JWT_SECRET` (`${JWT_SECRET:-cambiar_en_produccion}`) y se actualizó `FIREBASE_PROJECT_ID` a `FB_PROJECT_ID` en `docker-compose.yml`.

## Por qué
Ambos microservicios (`progIV-tpi-node` y `progIV-tpi-python`) residen en repositorios separados con sus propios `docker-compose.yml` y ambos nombraban `api` a su contenedor principal. Sin una red compartida y un alias distinto (`node` / `python`), la URL `http://python:8000` (y `http://node:3000` desde Python) no resolvía por DNS dentro de Docker, y la diferencia de formato en `JWT_SECRET` (`dev_secret_local` vs `cambiar-en-produccion`) impedía validar tokens `HS256` entre servicios al levantar con valores por defecto.

## Qué se agregó y qué se quitó
- **Se agregó:**
  - `Dockerfile` en la raíz de `progIV-tpi-node`.
  - Red externa `turnapp_net` y alias `node` en `docker-compose.yml`.
  - Soporte parametrizado de `${JWT_SECRET:-cambiar_en_produccion}` en `docker-compose.yml`.
- **Se quitó:**
  - El valor fijo `JWT_SECRET=dev_secret_local` y la variable legacy `FIREBASE_PROJECT_ID` en `docker-compose.yml`.

## Pros y contras
- **Pros:**
  - Permite comunicación directa por DNS interno (`http://node:3000` ↔ `http://python:8000`) manteniendo las bases de datos (`firestore` y `mongo`) aisladas en la red `default` de cada proyecto.
  - Mantiene la independencia de repositorios sin obligar a un monorepo.
  - Garantiza paridad de `JWT_SECRET` por defecto entre ambos entornos Docker.
- **Contras:**
  - Requiere crear la red externa una única vez antes del primer `docker compose up` (`docker network create turnapp_net`).

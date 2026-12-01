import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import { schemas } from '../../src/validators/schemas.js';
import { db } from '../../src/db/conexion.js';
import { config } from '../../src/config/env.js';
import * as authServicio from '../../src/services/authServicio.js';

test('auth: validacion Joi de registro y login', () => {
  const ok = schemas.registro.validate({
    nombre: 'Admin Test',
    email: 'admin@ejemplo.com',
    password: 'password123',
    rol: 'admin',
  });
  assert.strictEqual(ok.error, undefined);

  const corta = schemas.registro.validate({
    nombre: 'Admin',
    email: 'admin@ejemplo.com',
    password: '123',
  });
  assert.ok(corta.error, 'Debe rechazar contraseñas menores a 6 caracteres');

  const rolMalo = schemas.registro.validate({
    nombre: 'Admin',
    email: 'admin@ejemplo.com',
    password: 'password123',
    rol: 'superhacker',
  });
  assert.ok(rolMalo.error, 'Debe rechazar roles no permitidos');
});

test('auth: registro con bcryptjs y login con JWT en Firestore', async (t) => {
  const tieneCredenciales =
    Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
    Boolean(process.env.FB_SERVICE_ACCOUNT_KEY) ||
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_KEY) ||
    fs.existsSync(process.env.FB_SERVICE_ACCOUNT_PATH || 'serviceAccountKey.json');

  if (!tieneCredenciales) {
    t.skip('Omitido: se requiere Firestore Emulator o serviceAccountKey.json');
    return;
  }

  const email = `test_auth_${Date.now()}@ejemplo.com`;
  const password = 'claveSegura123';
  const creado = await authServicio.registrarUsuario({
    nombre: 'Usuario Auth Test',
    email,
    password,
    rol: 'admin',
  });

  assert.ok(creado.id);
  assert.strictEqual(creado.passwordHash, undefined, 'Nunca debe devolver el hash');

  try {
    await assert.rejects(
      () => authServicio.registrarUsuario({ nombre: 'Dup', email, password }),
      (err) => err.statusCode === 409
    );

    const { token, usuario } = await authServicio.iniciarSesion({ email, password });
    assert.ok(token);
    assert.strictEqual(usuario.rol, 'admin');

    const payload = jwt.verify(token, process.env.JWT_SECRET || config.jwtSecret, {
      algorithms: ['HS256'],
    });
    assert.strictEqual(payload.sub, creado.id);
    assert.strictEqual(payload.rol, 'admin');

    await assert.rejects(
      () => authServicio.iniciarSesion({ email, password: 'otraPassword' }),
      (err) => err.statusCode === 401
    );
  } finally {
    await db.collection('usuarios').doc(creado.id).delete();
  }
});

function crearDbMockAuth(datosIniciales = {}) {
  const colecciones = {
    usuarios: new Map(Object.entries(datosIniciales.usuarios || {})),
    alumnos: new Map(Object.entries(datosIniciales.alumnos || {})),
  };
  let seq = 1;

  const crearColeccion = (nombre) => ({
    where(campo, _op, valor) {
      return {
        limit() {
          return {
            async get() {
              const docs = [];
              for (const [id, data] of colecciones[nombre].entries()) {
                if (data[campo] === valor) {
                  docs.push({
                    id,
                    data: () => ({ ...data }),
                    ref: {
                      async update(parcial) {
                        colecciones[nombre].set(id, { ...data, ...parcial });
                      },
                    },
                  });
                  break;
                }
              }
              return { empty: docs.length === 0, docs };
            },
          };
        },
      };
    },
    async add(data) {
      const id = `${nombre}-${seq++}`;
      colecciones[nombre].set(id, { ...data });
      return { id };
    },
  });

  return {
    colecciones,
    collection: crearColeccion,
  };
}

test('auth: registrar alumno crea y vincula alumnoId en usuario y JWT', async () => {
  const dbMock = crearDbMockAuth();
  const creado = await authServicio.registrarUsuario(
    { nombre: 'Ana Perez', email: 'ana@ejemplo.com', password: 'password123', rol: 'alumno' },
    dbMock
  );

  assert.ok(creado.alumnoId);
  assert.strictEqual(dbMock.colecciones.alumnos.size, 1);

  const { token, usuario } = await authServicio.iniciarSesion(
    { email: 'ana@ejemplo.com', password: 'password123' },
    dbMock
  );

  assert.strictEqual(usuario.alumnoId, creado.alumnoId);
  const payload = jwt.verify(token, process.env.JWT_SECRET || config.jwtSecret, {
    algorithms: ['HS256'],
  });
  assert.strictEqual(payload.sub, creado.id);
  assert.strictEqual(payload.alumnoId, creado.alumnoId);
  assert.strictEqual(payload.rol, 'alumno');
});

test('auth: registrar alumno reutiliza documento existente en alumnos sin duplicar', async () => {
  const dbMock = crearDbMockAuth({
    alumnos: {
      'alu-existente': { nombre: 'Luis', email: 'luis@ejemplo.com', creditos: 5 },
    },
  });

  const creado = await authServicio.registrarUsuario(
    { nombre: 'Luis', email: 'luis@ejemplo.com', password: 'password123', rol: 'alumno' },
    dbMock
  );

  assert.strictEqual(creado.alumnoId, 'alu-existente');
  assert.strictEqual(dbMock.colecciones.alumnos.size, 1);
});

test('auth: iniciarSesion completa alumnoId en usuarios alumno legacy', async () => {
  const dbMock = crearDbMockAuth();
  const reg = await authServicio.registrarUsuario(
    { nombre: 'Admin Temp', email: 'legacy@ejemplo.com', password: 'password123', rol: 'admin' },
    dbMock
  );
  // Simulamos usuario legacy con rol alumno sin alumnoId guardado
  const usuarioLegacy = dbMock.colecciones.usuarios.get(reg.id);
  dbMock.colecciones.usuarios.set(reg.id, { ...usuarioLegacy, rol: 'alumno' });

  const { token, usuario } = await authServicio.iniciarSesion(
    { email: 'legacy@ejemplo.com', password: 'password123' },
    dbMock
  );

  assert.ok(usuario.alumnoId);
  assert.strictEqual(dbMock.colecciones.usuarios.get(reg.id).alumnoId, usuario.alumnoId);
  const payload = jwt.verify(token, process.env.JWT_SECRET || config.jwtSecret, {
    algorithms: ['HS256'],
  });
  assert.strictEqual(payload.alumnoId, usuario.alumnoId);
});

test('auth: crearAdminInicial crea admin y es idempotente si ya existe', async () => {
  const { crearAdminInicial } = await import('../../src/scripts/crear-admin.js');
  const dbMock = crearDbMockAuth();

  const primero = await crearAdminInicial(
    { nombre: 'Admin', email: 'admin@turnapp.com', password: 'Password123' },
    dbMock
  );
  assert.strictEqual(primero.creado, true);
  assert.strictEqual(primero.usuario.rol, 'admin');

  const segundo = await crearAdminInicial(
    { nombre: 'Admin', email: 'admin@turnapp.com', password: 'Password123' },
    dbMock
  );
  assert.strictEqual(segundo.creado, false);
  assert.ok(segundo.mensaje.includes('ya existe'));
});

test('scripts: construirEntornoEmulador define defaults sin pisar variables previas', async () => {
  const { construirEntornoEmulador } = await import('../../src/scripts/test-emulador.js');

  const defecto = construirEntornoEmulador({});
  assert.strictEqual(defecto.FIRESTORE_EMULATOR_HOST, 'localhost:8080');
  assert.strictEqual(defecto.FB_PROJECT_ID, 'demo-tp-prog4');
  assert.strictEqual(defecto.JWT_SECRET, 'cambiar_en_produccion');

  const custom = construirEntornoEmulador({ FIRESTORE_EMULATOR_HOST: '127.0.0.1:9090' });
  assert.strictEqual(custom.FIRESTORE_EMULATOR_HOST, '127.0.0.1:9090');
});

import { test } from 'node:test';
import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import { crearApp } from '../../src/app.js';
import { requierePropietarioORol } from '../../src/middlewares/auth.js';

const TEST_SECRET = 'clave-secreta-idor-test-con-suficiente-largo';

function crearMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

test('seguridad IDOR: permite acceso al propio recurso y a roles privilegiados', () => {
  const middleware = requierePropietarioORol('alumnoId');

  // Mismo alumno (sub === alumnoId)
  let pasoPropio = false;
  middleware(
    { usuario: { sub: 'alu-1', rol: 'alumno' }, params: { alumnoId: 'alu-1' } },
    crearMockRes(),
    () => { pasoPropio = true; }
  );
  assert.strictEqual(pasoPropio, true);

  // Admin accediendo a otro alumno
  let pasoAdmin = false;
  middleware(
    { usuario: { sub: 'adm-1', rol: 'admin' }, params: { alumnoId: 'alu-99' } },
    crearMockRes(),
    () => { pasoAdmin = true; }
  );
  assert.strictEqual(pasoAdmin, true);

  // Recepcionista accediendo a otro alumno
  let pasoRecep = false;
  middleware(
    { usuario: { sub: 'rec-1', rol: 'recepcionista' }, params: { alumnoId: 'alu-99' } },
    crearMockRes(),
    () => { pasoRecep = true; }
  );
  assert.strictEqual(pasoRecep, true);
});

test('seguridad IDOR: rechaza con 403 cuando un alumno intenta acceder al recurso de otro', () => {
  const middleware = requierePropietarioORol('alumnoId');
  const res = crearMockRes();
  let paso = false;

  middleware(
    { usuario: { sub: 'alu-1', rol: 'alumno' }, params: { alumnoId: 'alu-2' } },
    res,
    () => { paso = true; }
  );

  assert.strictEqual(paso, false);
  assert.strictEqual(res.statusCode, 403);
  assert.strictEqual(res.body.codigo, 'PROHIBIDO');
});

test('seguridad IDOR HTTP: /api/creditos bloquea con 403 a alumno consultando u operando sobre otro alumno', async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;

  const app = crearApp();
  const servidor = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = servidor.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const tokenAlumno1 = jwt.sign(
    { sub: 'alu-1', rol: 'alumno' },
    TEST_SECRET,
    { algorithm: 'HS256', expiresIn: '15m' }
  );

  try {
    const headers = {
      Authorization: `Bearer ${tokenAlumno1}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'clave-test-idor-1',
    };

    const rSaldo = await fetch(`${baseUrl}/api/creditos/alu-2`, { headers });
    assert.strictEqual(rSaldo.status, 403);

    const rHistorial = await fetch(`${baseUrl}/api/creditos/alu-2/historial`, { headers });
    assert.strictEqual(rHistorial.status, 403);

    const rDescontar = await fetch(`${baseUrl}/api/creditos/alu-2/descontar`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ cantidad: 1, motivo: 'Intento IDOR' }),
    });
    assert.strictEqual(rDescontar.status, 403);

    const rDevolver = await fetch(`${baseUrl}/api/creditos/alu-2/devolver`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ movimientoId: 'mov-1', motivo: 'Intento IDOR' }),
    });
    assert.strictEqual(rDevolver.status, 403);
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  }
});

test('seguridad HTTP: /api/alumnos, /api/profesores PUT/DELETE y /api/auth/register', async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;

  const app = crearApp();
  const servidor = app.listen(0);
  const { port } = servidor.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const tokenAlumno = jwt.sign({ sub: 'usr-1', alumnoId: 'alu-1', rol: 'alumno' }, TEST_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });

    // /api/alumnos sin token -> 401
    const rAlumnosSinAuth = await fetch(`${baseUrl}/api/alumnos`);
    assert.strictEqual(rAlumnosSinAuth.status, 401);

    // /api/alumnos listado o delete con rol alumno -> 403
    const rAlumnosListaAlumno = await fetch(`${baseUrl}/api/alumnos`, {
      headers: { Authorization: `Bearer ${tokenAlumno}` },
    });
    assert.strictEqual(rAlumnosListaAlumno.status, 403);

    const rAlumnosOtro = await fetch(`${baseUrl}/api/alumnos/alu-2`, {
      headers: { Authorization: `Bearer ${tokenAlumno}` },
    });
    assert.strictEqual(rAlumnosOtro.status, 403);

    const rAlumnosDelete = await fetch(`${baseUrl}/api/alumnos/alu-1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAlumno}` },
    });
    assert.strictEqual(rAlumnosDelete.status, 403);

    // /api/profesores PUT y DELETE requieren admin (sin token -> 401, alumno -> 403)
    const rProfPutSinAuth = await fetch(`${baseUrl}/api/profesores/p1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Test', email: 'test@mail.com' }),
    });
    assert.strictEqual(rProfPutSinAuth.status, 401);

    const rProfDeleteAlumno = await fetch(`${baseUrl}/api/profesores/p1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenAlumno}` },
    });
    assert.strictEqual(rProfDeleteAlumno.status, 403);

    // /api/auth/register rechaza rol privilegiado sin admin -> 403
    const rRegAdminSinAuth = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Hacker',
        email: 'hacker@mail.com',
        password: 'password123',
        rol: 'admin',
      }),
    });
    assert.strictEqual(rRegAdminSinAuth.status, 403);
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  }
});

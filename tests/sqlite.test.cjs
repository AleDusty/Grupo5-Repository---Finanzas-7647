const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const {
  SQLITE_SCHEMA,
  leerRegistros,
  guardarRegistros,
} = require('./generated/app/core/services/sqlite-store.js');
const { createLocalStore } = require('./generated/app/core/services/local-store.js');
const adapt = (db) => ({
  run: (sql, params) => (params ? db.prepare(sql).run(...params) : db.exec(sql)),
  exec: (sql) => [
    {
      values: db
        .prepare(sql)
        .all()
        .map((row) => [row.clave, row.valor]),
    },
  ],
});
test('SQLite nativo: persistencia física, reapertura, eliminación y rollback del adaptador SQL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tortishop-sqlite-'));
  const file = join(dir, 'tortishop.sqlite');
  let db;
  try {
    db = new DatabaseSync(file);
    db.exec(SQLITE_SCHEMA);
    const records = new Map([
      ['tortishop.local.v2', '{"credits":[]}'],
      ['migration-v6-sqlite', '1'],
    ]);
    guardarRegistros(adapt(db), records);
    db.close();
    db = undefined;
    assert.equal(readFileSync(file).subarray(0, 16).toString(), 'SQLite format 3\0');
    db = new DatabaseSync(file);
    assert.deepEqual(leerRegistros(adapt(db)), records);
    const normal = adapt(db);
    assert.throws(
      () =>
        guardarRegistros(
          {
            run(sql, params) {
              if (sql.startsWith('INSERT')) throw Error('Fallo simulado');
              return normal.run(sql, params);
            },
          },
          new Map([['nuevo', 'valor']]),
        ),
      /Fallo simulado/,
    );
    assert.deepEqual(leerRegistros(normal), records);
    records.delete('migration-v6-sqlite');
    guardarRegistros(normal, records);
    assert.deepEqual(leerRegistros(normal), records);
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SQLite: ventas y créditos demo se guardan en la base y se leen tras reabrirla', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tortishop-demo-sqlite-'));
  const file = join(dir, 'tortishop.sqlite');
  const session = new Map();
  let db;
  const localStoragePort = () => ({
    getItem(key) {
      return db.prepare('SELECT valor FROM registros WHERE clave = ?').get(key)?.valor ?? null;
    },
    setItem(key, value) {
      db.prepare('INSERT OR REPLACE INTO registros (clave, valor) VALUES (?, ?)').run(key, value);
    },
    removeItem(key) {
      db.prepare('DELETE FROM registros WHERE clave = ?').run(key);
    },
  });
  const sessionPort = {
    getItem: (key) => session.get(key) ?? null,
    setItem: (key, value) => session.set(key, value),
    removeItem: (key) => session.delete(key),
  };
  try {
    db = new DatabaseSync(file);
    db.exec(SQLITE_SCHEMA);
    let app = createLocalStore(localStoragePort(), sessionPort, () => '2026-12-01', true, true);
    await app.request('/login', 'POST', {
      usuario: 'admin@tortishop.pe',
      clave: 'TortiDemo2026',
    });
    const credits = await app.request('/creditos');
    assert.equal(credits.length, 2);
    assert.equal((await app.request('/ventas-contado')).length, 3);
    await app.request('/compras', 'POST', {
      proveedorId: 1,
      sucursalId: 1,
      items: [{ productoId: 1, cantidad: 2, costoUnitario: 12.5 }],
    });

    const persisted = JSON.parse(
      db.prepare('SELECT valor FROM registros WHERE clave = ?').get('tortishop.local.v2').valor,
    );
    assert.equal(persisted.credits.length, 2);
    assert.equal(persisted.cash.length, 3);
    assert.equal(persisted.purchases.length, 1);
    assert.equal(
      persisted.inventory.find((row) => row.productoId === 1 && row.sucursalId === 1).stock_actual,
      16,
    );
    assert.equal(persisted.demoDataVersion, 1);

    db.close();
    db = new DatabaseSync(file);
    app = createLocalStore(localStoragePort(), sessionPort, () => '2026-12-01', true, true);
    assert.equal((await app.request('/creditos')).length, 2);
    assert.equal((await app.request('/ventas-contado')).length, 3);
    assert.equal((await app.request('/compras')).length, 1);
    assert.equal(
      (await app.request('/data/inventario')).find(
        (row) => row.productoId === 1 && row.sucursalId === 1,
      ).stock_actual,
      16,
    );
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

let initSqlJs;
try {
  initSqlJs = require('sql.js');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
}
test(
  'SQLite WASM (sql.js): exportar y reabrir la base binaria',
  { skip: !initSqlJs && 'Instalar dependencia sql.js con npm ci' },
  async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run(SQLITE_SCHEMA);
    const records = new Map([['negocio', '{"clientes":[1],"creditos":[]}']]);
    guardarRegistros(db, records);
    const bytes = db.export();
    db.close();
    assert.equal(Buffer.from(bytes.subarray(0, 16)).toString(), 'SQLite format 3\0');
    const reopened = new SQL.Database(bytes);
    try {
      assert.deepEqual(leerRegistros(reopened), records);
    } finally {
      reopened.close();
    }
  },
);

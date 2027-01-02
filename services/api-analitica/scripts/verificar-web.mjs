// Ejecutar desde services/api-analitica con la web y NestJS en ejecución.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const web = 'http://127.0.0.1:5173';
function token(profile) {
  return execFileSync(
    process.execPath,
    ['--env-file=.env', 'scripts/token-desarrollo.mjs', 'dev-' + profile],
    { encoding: 'utf8' },
  ).trim();
}
async function request(path, jwt, expected = 200) {
  const response = await fetch(web + '/api/v1/' + path, {
    headers: { Authorization: 'Bearer ' + jwt },
    redirect: 'error',
  });
  assert.equal(response.status, expected, path);
  if (expected === 200) return response.json();
}
await request('access/me', 'invalid', 401);
for (const role of ['analista', 'jefe', 'admin']) {
  const jwt = token(role);
  const user = await request('access/me', jwt);
  assert.equal(user.rol, role);
  const summary = await request('performance/dashboard/executive', jwt);
  if (role === 'admin') {
    await request('territorial/warehouses', jwt, 403);
    for (const path of ['access/users', 'quality/summary', 'quality/sync-runs', 'quality/issues']) {
      await request(path, jwt);
    }
  } else {
    await request('access/users', jwt, 403);
    await request('quality/issues', jwt, 403);
    await request('territorial/warehouses?periodo=2026-13', jwt, 400);
    const rows = await request('territorial/warehouses', jwt);
    assert.equal(rows.length, Number(summary.bodegas));
    assert.equal(new Set(rows.map((row) => row.idBodega)).size, rows.length);
    assert.ok(rows.every((row) => Array.isArray(row.cupos)));
    const quotas = await request('performance/quotas', jwt);
    const sum = (values) => values.reduce((n, item) => n + Number(item.asignado), 0);
    assert.equal(sum(rows.flatMap((row) => row.cupos)), Number(quotas.asignado));
    if (role === 'jefe') {
      assert.ok(rows.every((row) => row.province === 'Zamora Chinchipe'));
      assert.equal((await request('territorial/warehouses?provincia=11', jwt)).length, 0);
    }
    for (const path of [
      'catalog/filters',
      'geo/layers/provincias',
      'geo/layers/competencia',
      'territorial/coverage',
      'recommendations',
      'distributors',
      'export/reports/bodegas.csv',
    ]) {
      if (path.endsWith('.csv')) {
        const csv = await fetch(web + '/api/v1/' + path, { headers: { Authorization: 'Bearer ' + jwt } });
        assert.equal(csv.status, 200);
        assert.match(csv.headers.get('content-type'), /csv/);
        await csv.body.cancel();
      } else await request(path, jwt);
    }
  }
  console.log(role, 'OK', summary.bodegas, 'bodegas');
}

const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const source = ts.transpileModule(fs.readFileSync('utils/submissionErrors.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exportsForTest = {};
vm.runInNewContext(source, { exports: exportsForTest });
const { submissionFailureFeedback: feedback, submissionSupportDetails: support } = exportsForTest;

let value = feedback({ message: 'Network request failed', stage: 'upload', fileName: 'camera 12.mov' });
assert.equal(value.title, 'Se interrumpió la conexión');
assert.match(value.message, /camera 12.mov/);
assert.match(value.message, /WiFi/);
assert.match(value.message, /borrador/);
value = feedback({ message: 'Esta acción requiere un administrador.', status: 403, stage: 'send' });
assert.match(value.title, /no permitió/);
assert.equal(value.reauthenticate, undefined, 'a forbidden operation must not be presented as an expired session');
value = feedback({ status: 401, message: 'Unauthorized' });
assert.equal(value.reauthenticate, true);
assert.equal(value.actionLabel, 'Volver a ingresar');
value = feedback({ message: 'could not execute statement; org.hibernate.exception.DataException', stage: 'send' });
assert.equal(value.title, 'El servidor rechazó un dato del reporte');
assert.doesNotMatch(value.message, /hibernate|execute statement/);
value = feedback({ message: 'La captura #12 del PC INNMONITOR25 está archivada. Selecciona otra captura.' });
assert.match(value.message, /#12/);
assert.match(value.message, /INNMONITOR25/);
assert.equal(value.actionLabel, 'Revisar capturas');
value = feedback({ message: 'Network request failed', stage: 'rules' });
assert.match(value.message, /comprobar los requisitos/);
value = feedback({ message: 'FileSystem copy failed: disk full', stage: 'draft' });
assert.equal(value.title, 'No se pudo guardar el borrador');
assert.match(value.message, /No cierres la app/);
assert.doesNotMatch(value.message, /siguen guardados/);
assert.doesNotMatch(value.message, /El servidor/);
assert.match(value.message, /Libera espacio/);
value = feedback({ message: 'Payload too large', status: 413 });
assert.match(value.title, /tamaño permitido/);
assert.match(value.message, /más liviana/);
value = feedback({ message: '<html>proxy failure</html>', status: 502 });
assert.doesNotMatch(value.message, /<html>/);
value = feedback({ message: 'Timed out', stage: 'send' }, { isEditMode: true });
assert.match(value.message, /formulario/);
assert.doesNotMatch(value.message, /borrador.*guardado/);
value = feedback({ message: 'Network request failed', stage: 'support' }, { kind: 'support' });
assert.match(value.message, /caso de soporte/);
assert.doesNotMatch(value.message, /borrador/);
const entry = { id: 'ref-123', timestamp: '2026-10-22T15:00:00Z', appVersion: 'v3.4.8' };
const info = support(entry, { message: 'Upload failed', stage: 'upload', fileName: 'camera.mov', status: 500 }, {
  reportId: 72, submissionId: 'stable-draft', Authorization: 'secret-token', password: 'private-password',
});
assert.match(info, /ref-123/);
assert.match(info, /camera.mov/);
assert.match(info, /Reporte: 72/);
assert.match(info, /stable-draft/);
assert.doesNotMatch(info, /secret-token|private-password/);
console.log('Passed: actionable errors by operation/file, permission vs session distinction, safe database errors, PC identity, honest draft-save failures and copyable support details without credentials.');

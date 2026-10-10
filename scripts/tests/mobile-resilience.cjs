const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
function load(file, mocks, globals = {}) {
  const exports = {};
  mocks = { '@/utils/controlledTransport': { controlledFetch: globals.fetch || (async () => { throw new Error('Unexpected controlled fetch'); }) }, ...mocks };
  const source = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(source, { exports, require: name => { if (!(name in mocks)) throw new Error(`Unexpected dependency: ${name}`); return mocks[name]; }, console, Blob, URL, ...globals }, { filename: file });
  return exports;
}
const delay = () => new Promise(resolve => setTimeout(resolve, 1));
function environment(platform) {
  const rows = new Map(); const files = new Map([['file:///cache/a.jpg', 'photo'], ['file:///cache/b.mp4', 'video']]);
  const blobs = new Map();
  let failWrite = false;
  const storage = {
    getItem: async key => rows.get(key) || null,
    setItem: async (key, value) => { await delay(); if (failWrite) throw new Error('disk full'); rows.set(key, value); },
    removeItem: async key => rows.delete(key),
  };
  const fileSystem = {
    documentDirectory: 'file:///documents/', makeDirectoryAsync: async () => {},
    getInfoAsync: async uri => ({ exists: files.has(uri) }),
    copyAsync: async ({ from, to }) => { if (!files.has(from)) throw new Error('file missing'); files.set(to, files.get(from)); },
    deleteAsync: async uri => { files.delete(uri); },
  };
  const indexedDB = { open: () => {
    const db = { createObjectStore() {}, transaction: () => {
      const tx = { objectStore: () => ({
        get: key => { const request = { result: blobs.get(key) }; queueMicrotask(() => tx.oncomplete()); return request; },
        put: (blob, key) => { blobs.set(key, blob); const request = { result: key }; queueMicrotask(() => tx.oncomplete()); return request; },
        delete: key => { blobs.delete(key); const request = {}; queueMicrotask(() => tx.oncomplete()); return request; },
      }) }; return tx;
    } };
    const request = { result: db }; queueMicrotask(() => { request.onupgradeneeded(); request.onsuccess(); }); return request;
  } };
  const mocks = { 'expo-file-system/legacy': fileSystem, 'react-native': { Platform: { OS: platform } } };
  const globalValues = { indexedDB, queueMicrotask, fetch: async () => { throw new Error('Expired blob URL'); } };
  function restart() {
    const evidence = load('services/draftEvidence.ts', mocks, globalValues);
    return load('services/DraftService.ts', { './draftEvidence': evidence, '@react-native-async-storage/async-storage': { default: storage } }).DraftService;
  }
  return { rows, files, restart, fail: value => { failWrite = value; } };
}
function draft(id, owner = 27) {
  return { localId: id, ownerUserId: owner, ownerUserName: `User ${owner}`, createdAt: '2026-10-06T10:00:00Z', updatedAt: '2026-10-06T10:00:00Z', images: [], description: 'Incident', status: 'draft' };
}
(async () => {
  const shifts = load('utils/shiftSession.js', {}).shiftSessionTimes;
  for (const [time, expected] of [['13:59', '14:30'], ['14:00', '14:30'], ['14:20', '14:30'], ['14:30', '22:30'], ['22:20', '22:30'], ['23:00', '06:30'], ['05:50', '06:30']]) {
    const result = shifts(`2026-10-06T${time}:00-05:00`);
    const local = new Date(new Date(result.expiresAt).getTime() - 5 * 60 * 60 * 1000).toISOString().slice(11,16);
    assert.equal(local, expected);
    assert.equal(new Date(result.expiresAt) - new Date(result.shiftEndsAt), 30 * 60 * 1000);
  }
  const native = environment('android'); let service = native.restart();
  await Promise.all([service.save(draft('first')), service.save(draft('second'))]);
  assert.equal((await service.getAll()).length, 2, 'concurrent saves must preserve both drafts');
  await service.save({ ...draft('first', 42), lastEditedByUserId: 42, monitorId: '42' });
  let continued = await service.getByIdForUser('first', 42);
  assert.equal(continued.ownerUserId, 27, 'handoff must preserve original creator');
  assert.equal(continued.lastEditedByUserId, 42);
  assert.equal(continued.monitorId, '42');
  await service.save({ ...draft('photos'), images: [{ uri: 'file:///cache/a.jpg', isRemote: false, evidenceId: 'photo' }, { uri: 'file:///cache/b.mp4', isRemote: false, evidenceId: 'video' }] });
  native.files.delete('file:///cache/a.jpg'); native.files.delete('file:///cache/b.mp4');
  service = native.restart();
  const restored = await service.getById('photos');
  assert.equal(restored.images.every(image => image.uri.startsWith('file:///documents/') && !image.missing), true, 'evidence must survive cache removal and app restart');
  await service.markSubmitted('photos', 93);
  await service.save(restored);
  assert.equal((await service.getById('photos')).submittedReportId, 93);
  native.fail(true);
  await assert.rejects(service.save({ ...draft('first'), description: 'not durable' }));
  assert.notEqual((await service.getById('first')).description, 'not durable');
  native.fail(false);
  await service.save({ ...draft('first'), description: 'retry saved' });
  assert.equal((await service.getById('first')).description, 'retry saved');
  await service.delete('photos');
  assert.equal(await service.getById('photos'), null);
  assert.equal(native.files.size, 0, 'draft removal must clean persistent evidence copies');
  const web = environment('web'); service = web.restart();
  await service.save({ ...draft('web'), images: [{ uri: 'blob:temporary', file: new Blob(['original evidence']), isRemote: false, evidenceId: 'photo' }] });
  service = web.restart();
  const webRestored = await service.getByIdForUser('web', 42);
  assert.equal(await webRestored.images[0].file.text(), 'original evidence', 'web evidence must survive page reload');
  assert.ok(webRestored.images[0].uri.startsWith('blob:'));
  const savedRaw = web.rows.get('LOCAL_PENDING_REPORTS');
  web.rows.set('LOCAL_PENDING_REPORTS', 'corrupt');
  await assert.rejects(service.save(draft('third')));
  assert.equal(web.rows.get('LOCAL_PENDING_REPORTS'), 'corrupt', 'corrupt storage must not be overwritten');
  web.rows.set('LOCAL_PENDING_REPORTS', savedRaw);
  console.log('Passed: shift boundaries, grace period, concurrent draft writes, handoff, persistent photos/videos, web reload, failed-save recovery, submission checkpoint and corrupt-storage preservation.');
})().catch(error => { console.error(error); process.exitCode = 1; });

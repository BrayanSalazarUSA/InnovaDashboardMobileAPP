const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
function load(file, mocks, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, {
    exports, Error, console, setTimeout, clearTimeout,
    require: name => {
      if (!(name in mocks)) throw new Error(`Unexpected dependency: ${name}`);
      return mocks[name];
    },
    ...globals,
  }, { filename: file });
  return exports;
}

const original = { uri: 'file:///documents/draft/camera.mov', type: 'video/quicktime', name: 'camera.mov' };
function environment(module, platform = 'android') {
  const warnings = [];
  const nativeModules = { SilentVideo: module };
  const silent = load('services/silentVideo.ts', {
    'react-native': { Platform: { OS: platform }, NativeModules: nativeModules },
    '@/utils/diagnostics': { recordDiagnostic: entry => warnings.push(entry) },
  });
  return { silent, warnings, nativeModules };
}

function apiWith(silent, status = 200, responseBody) {
  const requests = [];
  class MobileAuthError extends Error {}
  const api = load('services/api.js', {
    '@/utils/controlledTransport': { controlledFetch: async (url, options) => {
      requests.push({ url, options });
      return { status, ok: status === 200, text: async () => JSON.stringify(
        responseBody !== undefined ? responseBody : status === 200 ? { reportId: 55, status: 'success' } : { error: 'No se pudo guardar el reporte.' },
      ) };
    } },
    '@/utils/apiCache': { runWithCacheFallback: async value => value.loader() },
    '@/utils/fetchWithRetry': { fetchWithRetry: async () => { throw new Error('Unexpected retry'); } },
    '@/utils/apiBaseUrl': { resolveApiBaseUrl: () => 'https://test.invalid/api' },
    './reportEvidenceRules': {
      reportAuthorization: () => 'Bearer test-session',
      ReportEvidenceRulesService: { getEffective: async () => ({ minTotal: 1 }) },
    },
    './mobileAuth': { MobileAuthError },
    'react-native': { Platform: { OS: 'android' } },
    './silentVideo': silent,
  }, {
    console: { error() {}, warn() {} },
    FormData: class {
      constructor() { this.entries = []; }
      append(...args) { this.entries.push(args); }
    },
  }).ApiService;
  return { api, requests };
}

(async () => {
  // Conversion failures must retain the original URI, MIME type and filename.
  for (const module of [
    undefined,
    {},
    { prepare: () => { throw new Error('Native bridge failure'); } },
    { prepare: async () => { throw new Error('Unsupported camera codec'); } },
    ...[undefined, {}, { uri: '' }, { uri: '   ' }].map(result => ({ prepare: async () => result })),
  ]) {
    const { silent, warnings } = environment(module);
    const temporaryFiles = [];
    assert.equal(await silent.prepareSilentVideo(original, temporaryFiles), original);
    assert.equal(temporaryFiles.length, 0, 'never schedule the original for deletion');
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].level, 'warning');
  }

  for (const platform of ['ios', 'web']) {
    const { silent, warnings } = environment(undefined, platform);
    assert.equal(await silent.prepareSilentVideo(original, []), original);
    assert.equal(warnings.length, 0);
  }
  const photo = { uri: 'file:///documents/photo.jpg', type: 'image/jpeg', name: 'photo.jpg' };
  assert.equal(await environment(undefined).silent.prepareSilentVideo(photo, []), photo);

  for (const type of ['video/mp4', 'video/webm']) {
    const extension = type.split('/')[1];
    const temporaryFiles = [];
    const { silent, warnings } = environment({ prepare: async () => ({
      uri: `file:///cache/silent.${extension}`, type, temporary: true,
    }) });
    const prepared = await silent.prepareSilentVideo(original, temporaryFiles);
    assert.equal(prepared.uri, `file:///cache/silent.${extension}`);
    assert.equal(prepared.type, type);
    assert.equal(prepared.name, `camera.${extension}`);
    assert.deepEqual(temporaryFiles, [prepared.uri]);
    assert.equal(warnings.length, 0);
  }
  for (const temporary of [false, true]) {
    const temporaryFiles = [];
    const { silent } = environment({ prepare: async () => ({ uri: original.uri, temporary }) });
    assert.equal(await silent.prepareSilentVideo(original, temporaryFiles), original);
    assert.equal(temporaryFiles.length, 0, 'gallery files must never be deleted');
  }

  const invalidFiles = [];
  const invalid = environment({ prepare: async () => ({ uri: 'file:///cache/invalid.bin', type: 'application/octet-stream', temporary: true }) });
  assert.equal(await invalid.silent.prepareSilentVideo(original, invalidFiles), original);
  assert.deepEqual(invalidFiles, ['file:///cache/invalid.bin']);

  // Neither synchronous nor asynchronous cleanup failures may replace upload results.
  for (const module of [undefined, {},
    { removeTemporary: () => { throw new Error('Native cleanup failure'); } },
    { removeTemporary: async () => { throw new Error('Temporary file missing'); } },
  ]) await environment(module).silent.cleanupSilentVideos(['file:///cache/silent.mp4']);

  const removed = [];
  await environment({ removeTemporary: async uri => removed.push(uri) }).silent.cleanupSilentVideos([
    'file:///cache/silent.mp4', 'file:///cache/silent.mp4',
  ]);
  assert.deepEqual(removed, ['file:///cache/silent.mp4']);

  // Exercise the real preparation + multipart code, not a mocked preparation function.
  const failing = environment({ prepare: async () => { throw new Error('No se pudo quitar el audio del video.'); } });
  const upload = apiWith(failing.silent);
  const session = { user: { id: 9 } };
  const payload = { submittedByUserId: 9, clientSubmissionId: 'same-draft', evidences: [original, photo], linkedCaptureIds: [81] };
  assert.equal((await upload.api.createReport(payload, session)).reportId, 55);
  let request = upload.requests[0];
  let evidence = request.options.body.entries.filter(([key]) => key === 'evidences');
  assert.equal(evidence.length, 2, 'preserve every attachment when video conversion fails');
  assert.equal(evidence[0][1].uri, original.uri);
  assert.equal(evidence[0][1].type, original.type);
  assert.equal(evidence[0][1].name, original.name);
  assert.equal(evidence[1][1].uri, photo.uri);
  assert.equal(request.options.headers['Idempotency-Key'], 'same-draft');
  assert.equal(request.options.body.entries.find(([key]) => key === 'linkedCaptureIds')[1], '[81]');

  await upload.api.addPendingEvidences(55, [original], 9);
  request = upload.requests[1];
  assert.equal(request.options.method, 'PUT');
  assert.equal(request.options.body.entries[0][1].uri, original.uri);

  const successful = environment({
    prepare: async () => ({ uri: 'file:///cache/silent.mp4', type: 'video/mp4', temporary: true }),
    removeTemporary: () => { throw new Error('Cleanup failed'); },
  });
  const converted = apiWith(successful.silent);
  assert.equal((await converted.api.createReport(payload, session)).reportId, 55);
  evidence = converted.requests[0].options.body.entries.filter(([key]) => key === 'evidences');
  assert.equal(evidence[0][1].uri, 'file:///cache/silent.mp4');
  assert.equal(original.uri, 'file:///documents/draft/camera.mov', 'keep the draft original for retries');

  const rejected = apiWith(failing.silent, 500);
  await assert.rejects(() => rejected.api.createReport(payload, session), /No se pudo guardar el reporte/);
  assert.equal(rejected.requests.length, 1, 'never report a failed server upload as successful');
  const forbidden = apiWith(failing.silent, 403);
  await assert.rejects(() => forbidden.api.createReport(payload, session), error => error.status === 403 && error.stage === 'send');
  for (const body of [null, {}, 'unexpected proxy response', { reportId: 0 }, { reportId: -1 }, { reportId: true }]) {
    const unconfirmed = apiWith(failing.silent, 200, body);
    await assert.rejects(() => unconfirmed.api.createReport(payload, session), /no confirmó el número/);
  }
  const partial = apiWith(failing.silent, 200, { reportId: 55, status: 'partial' });
  assert.equal((await partial.api.createReport(payload, session)).status, 'partial');
  const callbackFiles = [];
  assert.equal(await upload.api.uploadPendingEvidencesSafely(55, [photo], 9, file => callbackFiles.push(file.uri)), 0);
  assert.deepEqual(callbackFiles, [photo.uri]);
  const unconfirmedFiles = [];
  assert.equal(await rejected.api.uploadPendingEvidencesSafely(55, [photo], 9, file => unconfirmedFiles.push(file.uri)), 1);
  assert.equal(unconfirmedFiles.length, 0, 'failed uploads must remain pending');
  console.log('Passed: original-video fallback, missing native module, failed conversion, invalid results, MP4/WebM conversion, gallery preservation, nonblocking cleanup, report creation, evidence updates, PC links, idempotency and server error propagation.');
})().catch(error => { console.error(error); process.exitCode = 1; });

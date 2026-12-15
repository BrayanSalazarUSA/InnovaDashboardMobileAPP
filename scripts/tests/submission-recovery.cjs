const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
const errorExports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, 'utils/submissionErrors.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: errorExports });
const diagnosticEntry = () => ({ id: 'test-reference', timestamp: '2026-10-22T15:00:00Z', appVersion: 'test' });

// Execute the actual event handlers with storage/network boundaries mocked.
function handler(file, name, context) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let initializer;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name) initializer = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(initializer, `Missing handler ${name}`);
  if (ts.isCallExpression(initializer)) initializer = initializer.arguments[0];
  const code = ts.transpileModule(`exports.handler = ${initializer.getText(source)};`, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  context.exports = {};
  vm.runInNewContext(code, context, { filename: `${file}:${name}` });
  return context.exports.handler;
}

const photo = uri => ({ uri, type: 'image/jpeg', name: 'photo.jpg', isRemote: false });
function reportEnvironment(edit = false) {
  const events = [];
  const env = {
    Error, Number, Date, console,
    ...errorExports, recordDiagnostic: diagnosticEntry, setFeedbackCopied: () => {},
    monitorId: '9', description: 'Incident', policeFirstResponderNotified: false,
    policeFirstResponderScene: '', session: { expiresAt: '2099-01-01T00:00:00Z' },
    images: [photo('file:///gallery/a.jpg')], submissionLock: { current: false },
    submittedSuccessfully: { current: false }, draftIdentity: { current: edit ? null : 'stable-draft' },
    currentDraftId: edit ? null : 'stable-draft', isEditMode: edit, id: edit ? '55' : undefined,
    holdSessionForUpload: () => () => events.push('release-session'),
    persistCurrentDraft: async () => edit ? undefined : { localId: 'stable-draft', ownerUserId: 9 },
    properties: [{ id: '27' }], incidents: [{ id: '26' }], availableMonitors: [{ id: '9' }],
    user: { id: 9 }, incidentId: '26', isHighPriority: false, startTime: '10:00', endTime: '11:00',
    followings: [], incidentLocations: [], pcCaptures: [],
    normalizeId: value => Number(value), cleanSubmitErrorMessage: value => value,
    MobileAuthError: class extends Error {},
    setFormFeedback: value => { env.feedback = value; },
    setSubmitting: () => {}, setResumedDraft: () => {},
    setImages: update => { env.images = update(env.images); },
    resetForm: () => events.push('reset'), router: { replace: () => events.push('navigate') },
    linkCapturesToReport: async () => {},
    DraftService: {
      flushPendingWrites: async () => {},
      getById: async () => ({ images: [photo('file:///documents/draft-evidence/a')] }),
      markSubmitted: async () => events.push('checkpoint'),
      delete: async () => events.push('delete'),
    },
    ApiService: {
      createReport: async payload => { env.payload = payload; return { reportId: 55, status: 'success' }; },
      updateReport: async () => events.push('update'),
      uploadPendingEvidencesSafely: async () => 0,
    },
  };
  return { env, events, submit: handler('app/(drawer)/new.tsx', 'performSubmit', env) };
}

(async () => {
  let report = reportEnvironment();
  await report.submit('27');
  assert.equal(report.env.payload.evidences[0].uri, 'file:///documents/draft-evidence/a');
  assert.deepEqual(report.events, ['checkpoint', 'delete', 'reset', 'navigate', 'release-session']);

  report = reportEnvironment();
  report.env.ApiService.createReport = async () => ({ reportId: 55, status: 'partial' });
  await report.submit('27');
  assert.equal(report.env.feedback.title, 'Reporte #55 guardado; faltan evidencias');
  assert.equal(report.env.feedback.reference, 'test-reference');
  assert.deepEqual(report.events, ['checkpoint', 'release-session']);
  assert.equal(report.env.submittedSuccessfully.current, false);

  report = reportEnvironment();
  report.env.DraftService.getById = async () => ({ images: [{ ...photo('file:///documents/missing'), missing: true }] });
  await report.submit('27');
  assert.match(report.env.feedback.message, /Falta una evidencia/);
  assert.equal(report.env.payload, undefined);
  assert.deepEqual(report.events, ['release-session']);

  report = reportEnvironment();
  report.env.ApiService.createReport = async () => { throw new Error('Network request failed'); };
  await report.submit('27');
  assert.deepEqual(report.events, ['release-session']);
  assert.equal(report.env.submissionLock.current, false, 'failed requests must allow another attempt');

  report = reportEnvironment(true);
  report.env.images = [photo('file:///a.jpg'), photo('file:///b.jpg')];
  report.env.pcCaptures = [{ id: 81 }];
  const uploads = [];
  report.env.ApiService.uploadPendingEvidencesSafely = async (id, files, userId, confirmed) => {
    uploads.push(files.map(file => file.uri));
    confirmed(files[0]);
    return files.length - 1;
  };
  report.env.linkCapturesToReport = async () => { throw new Error('PC link failed'); };
  await report.submit('27');
  assert.equal(report.env.feedback.title, 'Reporte #55 actualizado; faltan evidencias');
  assert.deepEqual(Array.from(report.env.images, file => file.uri), ['file:///b.jpg']);
  assert.deepEqual(report.events, ['update', 'release-session']);
  report.env.linkCapturesToReport = async () => {};
  await report.submit('27');
  assert.deepEqual(Array.from(uploads[1]), ['file:///b.jpg'], 'retry only unconfirmed attachments');
  assert.deepEqual(report.events, ['update', 'release-session', 'update', 'reset', 'navigate', 'release-session']);

  const state = {
    Error, Number, console, ...errorExports, editingTicket: null, images: [photo('file:///a.jpg'), photo('file:///b.jpg')],
    requestIdentity: { userId: 9 },
    setImages: update => { state.images = update(state.images); },
    setEditingTicket: value => { state.editingTicket = value; },
    setFormVisible: () => { state.closed = true; },
    setSimilarVisible: () => {}, setSimilarSuggestions: () => {}, setSimilarPreview: () => {}, setPendingPayload: () => {},
    resetForm: () => { state.reset = true; }, loadTickets: async () => {}, setFeedback: () => {},
    recordDiagnostic: diagnosticEntry, Alert: { alert: (...args) => { state.alert = args; } },
    SupportTicketsApi: {
      create: async () => { state.created = (state.created || 0) + 1; return { id: 77 }; },
      update: async id => { state.updated = id; return { id }; },
      uploadAttachment: async (id, file) => {
        if (file.uri === 'file:///b.jpg' && !state.allowSecondPhoto) throw new Error('Upload failed');
      },
    },
  };
  state.uploadImages = handler('app/(drawer)/support-tickets.tsx', 'uploadImages', state);
  const finish = handler('app/(drawer)/support-tickets.tsx', 'finishSubmit', state);
  await finish({ title: 'Network incident' }, null);
  assert.equal(state.created, 1);
  assert.equal(state.editingTicket.id, 77);
  assert.equal(state.closed, undefined);
  assert.equal(state.reset, undefined);
  assert.match(state.alert[0], /faltan fotos/);
  assert.deepEqual(Array.from(state.images, file => file.uri), ['file:///b.jpg']);
  state.allowSecondPhoto = true;
  await finish({ title: 'Network incident' }, null);
  assert.equal(state.created, 1, 'do not create another support case after a confirmed creation');
  assert.equal(state.updated, 77);
  assert.equal(state.closed, true);
  assert.equal(state.reset, true);
  state.closed = undefined;
  state.reset = undefined;
  state.images = [photo('file:///pending.jpg')];
  state.SupportTicketsApi.update = async () => ({});
  await assert.rejects(() => finish({ title: 'Network incident' }, null), /no confirmó el número/);
  assert.equal(state.closed, undefined);
  assert.equal(state.reset, undefined);
  assert.equal(state.images.length, 1, 'an invalid confirmation must not discard pending photos');
  console.log('Passed: durable draft evidence, partial confirmations, missing files, network recovery, pending-only edit retries and support-case photo recovery without duplicate confirmed cases.');
})().catch(error => { console.error(error); process.exitCode = 1; });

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
  vm.runInNewContext(source, { exports, require: name => { if (!(name in mocks)) throw new Error(`Unexpected dependency: ${name}`); return mocks[name]; }, console, Date, Number, Error, AbortController, setTimeout, clearTimeout, ...globals }, { filename: file });
  return exports;
}
(async () => {
  const { countReportEvidence, evidenceRequirementText } = load('utils/reportEvidence.ts', {});
  const supervisor = { minPhotos: 0, minVideos: 0, minTotal: 1 };
  const monitor = { minPhotos: 2, minVideos: 2, minTotal: 4 };
  const photo = { uri: 'file:///a.jpg', type: 'image/jpeg' };
  const video = { uri: 'file:///a.mp4', type: 'video/mp4' };
  assert.equal(countReportEvidence([photo], [], supervisor).meetsMinimum, true);
  assert.equal(countReportEvidence([video], [], supervisor).meetsMinimum, true);
  assert.equal(countReportEvidence([], [], supervisor).meetsMinimum, false);
  assert.equal(countReportEvidence([photo, photo, photo, photo], [], monitor).meetsMinimum, false);
  assert.equal(countReportEvidence([photo, photo, video, video], [], monitor).meetsMinimum, true);
  assert.equal(countReportEvidence([video, video], [{ id: 1, captureType: 'IMAGE' }, { id: 1, captureType: 'IMAGE' }], monitor).meetsMinimum, false);
  assert.equal(countReportEvidence([], [{ id: 1, captureType: 'VIDEO' }], supervisor).meetsMinimum, true);
  assert.equal(countReportEvidence([], [], { minPhotos: 0, minVideos: 0, minTotal: 0 }).meetsMinimum, true);
  assert.match(evidenceRequirementText(supervisor), /una foto o un video/);
  assert.match(evidenceRequirementText(monitor), /2 fotos y 2 videos/);
  assert.match(evidenceRequirementText({ minPhotos: 1, minVideos: 0, minTotal: 3 }), /1 foto.*3 evidencias/);

  const storage = new Map(); let authPayload;
  const auth = load('services/mobileAuth.ts', {
    '@react-native-async-storage/async-storage': { default: { getItem: async key => storage.get(key), setItem: async (key, value) => storage.set(key, value), removeItem: async key => storage.delete(key) } },
    'expo-secure-store': { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1, getItemAsync: async key => storage.get(key), setItemAsync: async (key, value) => storage.set(key, value), deleteItemAsync: async key => storage.delete(key) },
    'react-native': { Platform: { OS: 'android' } },
    '@/utils/apiBaseUrl': { resolveApiBaseUrl: () => 'https://test.invalid/api' },
    '@/utils/fetchWithRetry': { fetchWithRetry: async () => ({ ok: true, text: async () => JSON.stringify(authPayload) }) },
    '@/utils/shiftSession': { shiftSessionTimes: () => ({ expiresAt: new Date(Date.now() + 3600000).toISOString(), shiftEndsAt: new Date(Date.now() + 1800000).toISOString() }) },
  });
  const expiry = new Date(Date.now() + 1800000).toISOString();
  authPayload = { id: 9, name: 'Supervisor', roleName: 'Supervisor', passwordConfigured: true, reportToken: 'scoped-token', reportTokenExpiresAt: expiry };
  const session = await auth.MobileAuthService.authenticate({ id: 9 }, 'password');
  assert.equal(session.reportToken, 'scoped-token');
  assert.equal(session.expiresAt, expiry, 'server expiry must bound local session');
  assert.equal(session.user.reportToken, undefined, 'tokens must not leak into user catalog cache');
  await auth.MobileAuthService.saveSession(session);
  assert.equal((await auth.MobileAuthService.restoreSession()).reportToken, session.reportToken);
  await auth.MobileAuthService.saveSession({ ...session, reportToken: undefined });
  assert.equal(await auth.MobileAuthService.restoreSession(), null, 'old sessions must require a fresh login');
  authPayload = { ...authPayload, reportToken: undefined };
  await assert.rejects(() => auth.MobileAuthService.authenticate({ id: 9 }, 'password'), /sesión válida/);

  let ruleResponse = supervisor; let status = 200; const requests = [];
  const rules = load('services/reportEvidenceRules.ts', {
    './mobileAuth': auth,
    '@/utils/apiBaseUrl': { resolveApiBaseUrl: () => 'https://test.invalid/api' },
    '@/utils/fetchWithRetry': { fetchWithRetry: async (url, options) => { requests.push({ url, options }); return { status, ok: status === 200, json: async () => ruleResponse }; } },
  });
  assert.equal(rules.reportAuthorization(session), 'Bearer scoped-token');
  assert.throws(() => rules.reportAuthorization({ ...session, reportTokenExpiresAt: 'invalid' }));
  assert.throws(() => rules.reportAuthorization({ ...session, expiresAt: 'invalid' }));
  assert.throws(() => rules.reportAuthorization({ ...session, reportTokenExpiresAt: new Date(0).toISOString() }));
  assert.equal((await rules.ReportEvidenceRulesService.getEffective(session)).minTotal, 1);
  ruleResponse = monitor;
  assert.equal((await rules.ReportEvidenceRulesService.getEffective(session)).minPhotos, 2, 'rule changes must not be hidden by cached data');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer scoped-token');
  for (const rule of [null, { minPhotos: 0.5, minVideos: 0, minTotal: 1 }, { minPhotos: 2, minVideos: 2, minTotal: 1 }]) assert.throws(() => rules.parseEvidenceRule(rule));
  status = 401;
  await assert.rejects(() => rules.ReportEvidenceRulesService.getEffective(session), error => error instanceof auth.MobileAuthError && error.status === 401);
  status = 403;
  await assert.rejects(() => rules.ReportEvidenceRulesService.getEffective(session), error => error.status === 403 && !(error instanceof auth.MobileAuthError));

  let responseStatus = 200; let ruleLoads = 0; const uploads = [];
  const api = load('services/api.js', {
    '@/utils/apiCache': { runWithCacheFallback: async value => value.loader() },
    '@/utils/fetchWithRetry': { fetchWithRetry: async () => { throw new Error('Unexpected fetchWithRetry'); } },
    '@/utils/apiBaseUrl': { resolveApiBaseUrl: () => 'https://test.invalid/api' },
    './reportEvidenceRules': { reportAuthorization: rules.reportAuthorization, ReportEvidenceRulesService: { getEffective: async () => { ruleLoads++; return supervisor; } } },
    './mobileAuth': auth,
    'react-native': { Platform: { OS: 'android' } },
    './silentVideo': { prepareSilentVideo: async file => file, cleanupSilentVideos: async () => {} },
  }, { FormData: class { constructor() { this.values = []; } append(...args) { this.values.push(args); } }, fetch: async (url, options) => { uploads.push({ url, options }); return { status: responseStatus, ok: responseStatus === 200, text: async () => JSON.stringify({ reportId: 55, status: 'success' }) }; } });
  const payload = { submittedByUserId: 9, contributedBy: { id: 42 }, clientSubmissionId: 'stable-key', evidences: [photo] };
  assert.equal((await api.ApiService.createReport(payload, session)).reportId, 55);
  assert.equal(uploads[0].options.headers.Authorization, 'Bearer scoped-token');
  assert.equal(uploads[0].options.headers.Userid, '9', 'handoff attribution must use authenticated sender, not selected responsible');
  assert.equal(uploads[0].options.headers['Idempotency-Key'], 'stable-key');
  await assert.rejects(() => api.ApiService.createReport(payload, null));
  assert.equal(uploads.length, 1, 'never fall back to anonymous creation');
  responseStatus = 401;
  await assert.rejects(() => api.ApiService.createReport(payload, session), error => error instanceof auth.MobileAuthError && error.status === 401);
  assert.equal(ruleLoads, 2);
  console.log('Passed: dynamic evidence counts, PC deduplication, secure session restore, token expiry, current rules, authenticated submission, draft handoff identity, stable resend key and rejected anonymous fallback.');
})().catch(error => { console.error(error); process.exitCode = 1; });

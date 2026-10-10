const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');

function load(file, mocks) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(source, { exports, require: name => {
    assert.ok(name in mocks, `Missing mock: ${name}`);
    return mocks[name];
  } });
  return exports;
}

async function checkPlatform(platform) {
  const values = new Map();
  const storage = {
    getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => { values.set(key, value); },
    removeItem: async key => { values.delete(key); },
  };
  const forbidden = () => { throw new Error('Wrong storage platform'); };
  const secure = platform === 'web' ? {} : {
    getItemAsync: storage.getItem, setItemAsync: storage.setItem, deleteItemAsync: storage.removeItem,
  };
  const mocks = {
    'expo-secure-store': secure,
    '@react-native-async-storage/async-storage': { default: platform === 'web' ? storage : { getItem: forbidden, setItem: forbidden } },
    'react-native': { Platform: { OS: platform } },
    'expo-crypto': { randomUUID: () => 'test-device-id' },
    'expo-constants': { default: {} },
  };
  const identity = load('utils/deviceIdentity.ts', mocks);
  assert.equal(await identity.getStoredDeviceIdAsync(), null);
  assert.equal(await identity.getStoredDeviceNameAsync(), null);
  await identity.storeDeviceNameAsync('  Monitor   Norte  ');
  const reloaded = load('utils/deviceIdentity.ts', mocks);
  assert.equal(await reloaded.getStoredDeviceIdAsync(), 'test-device-id');
  assert.equal(await reloaded.getStoredDeviceNameAsync(), 'Monitor Norte');
  assert.equal(await reloaded.getOrCreateDeviceIdAsync(), 'test-device-id');
  await assert.rejects(identity.storeDeviceNameAsync('   '));
  const push = load('utils/pushNotifications.ts', mocks);
  await push.storeExpoPushTokenAsync('test-token');
  assert.equal(await push.getStoredExpoPushTokenAsync(), platform === 'web' ? null : 'test-token');
  if (platform === 'web') assert.equal(await push.getExpoPushTokenAsync(), null);
  await push.clearStoredExpoPushTokenAsync();
  assert.equal(await push.getStoredExpoPushTokenAsync(), null);
}

async function checkPartialFailure() {
  const states = [];
  let focus;
  let failIdentity = true;
  const jsx = (type, props) => ({ type, props });
  const screen = load('app/(drawer)/diagnostics.tsx', {
    '@/providers/ThemeProvider': { useAppTheme: () => ({ themeStyle: style => style, themeColor: color => color }) },
    'react': {
      useCallback: callback => callback,
      useState: value => {
        const index = states.push(value) - 1;
        return [value, next => { states[index] = next; }];
      },
    },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@expo/vector-icons': { Ionicons: 'Icon' },
    '@react-navigation/native': { useFocusEffect: callback => { focus = callback; } },
    'expo-clipboard': {},
    'react-native': {},
    '../../utils/deviceIdentity': {
      getStoredDeviceIdAsync: async () => { if (failIdentity) throw new Error('Storage unavailable'); return 'device-id'; },
      getStoredDeviceNameAsync: async () => 'Monitor Norte',
    },
    '../../utils/diagnostics': { getAppVersionLabel: () => 'test', getDiagnosticEntries: async () => ['saved-error'] },
    '../../utils/apiBaseUrl': { resolveApiBaseUrl: () => 'https://example.invalid' },
    '../../utils/pushNotifications': { getStoredExpoPushTokenAsync: async () => null },
    '../_components/AppVersionFooter': {},
  }).default;
  screen();
  focus();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(states[0][0], 'saved-error', 'one failed read must not discard diagnostics');
  assert.equal(states[1], false, 'loading must stop after a read failure');
  assert.equal(states[5], 'Monitor Norte');
  assert.ok(states[7], 'failed storage must show a recoverable message');
  failIdentity = false;
  focus();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(states[4], 'device-id');
  assert.equal(states[7], null, 'successful retry must clear the error');
}

(async () => {
  for (const platform of ['web', 'android', 'ios']) await checkPlatform(platform);
  await checkPartialFailure();
  console.log('Passed: web storage without SecureStore, persistent device identity, native secure storage, web push exclusion, partial diagnostics failure and retry.');
})().catch(error => { console.error(error); process.exitCode = 1; });

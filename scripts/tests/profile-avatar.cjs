const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
function load(file, mocks, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, require: name => mocks[name], process: { env: { EXPO_PUBLIC_BUCKET: 'https://bucket.example/' } }, ...globals });
  return exports;
}
const profile = load('utils/profileImage.js', {});
assert.equal(profile.resolveProfileImageUrl('/users/photo.jpg'), 'https://bucket.example/users/photo.jpg');
assert.equal(profile.resolveProfileImageUrl('https://cdn.example/photo.jpg'), 'https://cdn.example/photo.jpg');
for (const image of [null, '', ' ', 'javascript:alert(1)', 'file:///photo.jpg']) assert.equal(profile.resolveProfileImageUrl(image), undefined);
assert.equal(profile.profileInitials('  Carlos Andrés Muñoz  '), 'CM');
assert.equal(profile.profileInitials('Monitoring Room'), 'MR');
assert.equal(profile.profileInitials('Ángela'), 'Á');
assert.equal(profile.profileInitials(undefined), '?');
let failedUri;
const jsx = (type, props) => ({ type, props });
const avatar = load('app/components/common/UserAvatar.tsx', {
  'react': { useState: () => [failedUri, value => { failedUri = value; }] },
  'react/jsx-runtime': { jsx, jsxs: jsx },
  'react-native': { Image: 'Image', Text: 'Text', View: 'View', StyleSheet: { create: styles => styles, absoluteFillObject: {} } },
  '@/constants/operationalTheme': { OPERATIONAL_COLORS: { gold: '#E0B035' } },
  '@/utils/profileImage': profile,
}).default;
let tree = avatar({ name: 'Monitoring Room', image: '/users/photo.jpg' });
assert.equal(tree.props.children[0].props.children, 'MR');
assert.equal(tree.props.children[1].props.source.uri, 'https://bucket.example/users/photo.jpg');
tree.props.children[1].props.onError();
tree = avatar({ name: 'Monitoring Room', image: '/users/photo.jpg' });
assert.equal(tree.props.children[1], null, 'failed photos must reveal initials');
tree = avatar({ name: 'Monitoring Room', image: '/users/new-photo.jpg' });
assert.equal(tree.props.children[1].props.source.uri, 'https://bucket.example/users/new-photo.jpg', 'a changed photo must retry');
tree = avatar({ name: 'Alejandra Grajales' });
assert.equal(tree.props.children[0].props.children, 'AG');
assert.equal(tree.props.children[1], null);
console.log('Passed: profile URL resolution, initials, missing photos, failed image fallback and retry when the profile photo changes.');

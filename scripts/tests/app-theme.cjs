const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const moduleExports = {};
const source = ts.transpileModule(fs.readFileSync('utils/themeStyles.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
new Function('exports', source)(moduleExports);
const { darkColor, resolveThemeStyle, DARK_COLORS } = moduleExports;
const style = [{ backgroundColor: '#FFFFFF', borderColor: '#DCE3EB', padding: 16 },
  { color: '#152238', transform: [{ scale: 0.9 }] }];
assert.equal(resolveThemeStyle(style, false), style, 'light mode preserves original styles');
const dark = resolveThemeStyle(style, true);
assert.equal(dark[0].backgroundColor, DARK_COLORS.surface);
assert.equal(dark[0].borderColor, DARK_COLORS.border);
assert.equal(dark[0].padding, 16);
assert.equal(dark[1].color, DARK_COLORS.ink);
assert.equal(dark[1].transform, style[1].transform);
assert.equal(resolveThemeStyle({ backgroundColor: '#E0B035', color: '#302400' }, true).color, '#302400', 'gold badges keep their dark labels');
assert.equal(style[0].backgroundColor, '#FFFFFF', 'shared styles are not mutated');
assert.equal(darkColor('#006BB3', 'background'), '#006BB3', 'solid brand actions stay blue');
assert.equal(darkColor('#E0B035', 'background'), '#E0B035', 'solid brand accents stay gold');
assert.equal(darkColor('#000', 'background'), '#000', 'media backgrounds remain black');
assert.equal(darkColor('white'), 'white', 'button labels stay white');
assert.equal(darkColor('rgba(0,0,0,0.6)', 'background'), 'rgba(0,0,0,0.6)', 'media overlays retain transparency');
const pressedStyle = resolveThemeStyle(({ pressed }) => ({ backgroundColor: pressed ? '#F2F6FA' : '#FFFFFF' }), true);
assert.equal(pressedStyle({ pressed: false }).backgroundColor, DARK_COLORS.surface);
assert.notEqual(pressedStyle({ pressed: true }).backgroundColor, '#F2F6FA');
function luminance(hex) { return hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum,v,i) => sum + v * [0.2126,0.7152,0.0722][i], 0); }
function contrast(a,b) { const x=luminance(a),y=luminance(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); }
for (const foreground of [DARK_COLORS.ink,DARK_COLORS.muted,DARK_COLORS.gold,DARK_COLORS.blue,DARK_COLORS.error,DARK_COLORS.success]) {
  for (const background of [DARK_COLORS.background,DARK_COLORS.surface,DARK_COLORS.raised]) assert.ok(contrast(foreground,background)>=4.5, foreground+' on '+background+' must pass AA');
}
for (const surface of [DARK_COLORS.surface, DARK_COLORS.raised]) assert.ok(contrast(DARK_COLORS.border, surface) >= 3, 'control outlines remain visible');
console.log('Passed: dark theme roles, readable dark roles, reversible styles, pressed states and preserved media/action colors.');

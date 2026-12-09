import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL('../client-app/' + name, import.meta.url), 'utf8');
const html = read('index.html');
const script = read('renderer.js');
const css = read('styles.css');
const pkg = JSON.parse(read('package.json'));

assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'desktop must use a valid semantic version');
for (const theme of ['claro', 'gris', 'noche']) {
  assert.match(html, new RegExp('data-theme-option="' + theme + '"'),
    'theme must have an accessible action in header: ' + theme);
  assert.match(css, new RegExp('\\[data-theme="' + theme + '"\\]'),
    'theme requires scoped style variables: ' + theme);
}
assert.match(html, /role="group" aria-label="Tema de userFLOW"/);
assert.match(script, /window\.localStorage\.setItem\(THEME_KEY, selected\)/,
  'theme should persist locally without server requests');
assert.match(script, /window\.localStorage\.getItem\(THEME_KEY\)/);
assert.match(script, /return AVAILABLE_THEMES\.has\(stored\) \? stored : 'noche'/,
  'new users should start with neutral dark theme; saved themes remain unchanged');
assert.match(script, /if \(launchingProfiles\.has\(profile\.id\)\) return/,
  'double clicks should not start duplicate profile launches');
assert.match(script, /syncProfileLaunching\(profile\.id, true\)/);
assert.match(script, /syncProfileLaunching\(profile\.id, false\)/);
assert.match(script, /if \(launchingProfiles\.has\(profile\.id\)\) showProfileLaunching\(card, true\)/,
  'heartbeat catalog renders must not reset a launching card');
assert.match(script, /card\.setAttribute\('aria-busy', String\(launching\)\)/);
assert.match(script, /state\.setAttribute\('aria-live', 'polite'\)/);
assert.match(css, /\.profile-card\.launching \.card-state::before/,
  'loading button must show a visible spinner');
assert.match(css, /\.profile-card\.launching::after/,
  'loading card must display an indeterminate progress line');
assert.match(css, /prefers-reduced-motion: reduce/,
  'animations must honor reduced-motion preferences');
assert.match(css, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/,
  'profile cards should have a compact 4-column desktop grid');
assert.doesNotMatch(script, /ipcRenderer\.invoke\([^)]*theme/i,
  'local theme preferences should not call the server');
console.log('userFLOW theme selection and double-click protection: OK');

assert.match(html,/class="catalog-intro"/);
assert.match(css,/--ui-bg:#1c1e23/);
assert.match(read('browser.css'),/\.browser-chrome \{ background:#1c1e23/);
assert.match(read('profile-window.css'),/\.profile-chrome \{ background:#1c1e23/);
assert.match(read('main.js'),/titleBarOverlay: \{ color: '#1c1e23'/);

/* Test actual final theme declarations, not the older fallback palette. */
function luminance(hex) {
  const rgb = hex.match(/[0-9a-f]{2}/gi).map(x => parseInt(x,16)/255).map(x => x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
function contrast(a,b) {
  const l=[luminance(a),luminance(b)].sort((x,y)=>y-x);
  return (l[0]+.05)/(l[1]+.05);
}
for (const theme of ['noche','gris','claro']) {
  const re = new RegExp('\\.launcher-screen\\[data-theme="'+theme+'"\\] \\{([^}]+)\\}','g');
  const block = [...css.matchAll(re)].at(-1)[1];
  const value = key => {
    const match = block.match(new RegExp('--ui-'+key+':\\s*(#[0-9a-f]{6})\\b','i'));
    assert.ok(match,theme+' '+key); return match[1];
  };
  const bg=value('bg'),panel=value('panel'),hover=value('hover');
  assert.ok(theme==='noche' ? luminance(panel)>luminance(bg) : luminance(panel)<luminance(bg),theme+' card direction');
  assert.ok(Math.abs(luminance(panel)-luminance(bg))>.02,theme+' card separation');
  assert.ok(theme==='noche' ? luminance(hover)>luminance(panel) : luminance(hover)<luminance(panel),theme+' hover separation');
  for (const key of ['text','muted']) for (const surface of [bg,panel,hover]) assert.ok(contrast(value(key),surface)>=4.5,theme+' readable '+key);
}
console.log('Three theme contrast and readable text: OK');

assert.match(script,/card.dataset.artwork = profileArtworkTheme\(profile\)/);
assert.match(script,/card.append\(makeCardArtwork\(profile\), image, body, footer\)/);
assert.match(script,/syncCardArtwork\(card, profile.imageUrl\)/);
assert.match(script,/syncCardArtwork\(card, imageUrl\)/);
assert.match(script,/artwork.setAttribute\('aria-hidden', 'true'\)/);
assert.match(css,/\.profile-artwork \{[\s\S]*?pointer-events:none/);
assert.match(css,/\.profile-card\[data-artwork\]::before[\s\S]*?linear-gradient/);
assert.match(css,/\.profile-card\[data-artwork\]\.launching::after \{ z-index:3/);
const artworkSource=script.slice(script.indexOf('function profileArtworkTheme('),script.indexOf('function makeProfileCard('));
assert.doesNotMatch(artworkSource,/fetch\(|ipcRenderer|innerHTML/);
const {runInNewContext}=await import('node:vm');
const themeFn=runInNewContext(artworkSource.slice(0,artworkSource.indexOf('function makeCardArtwork('))+'\nprofileArtworkTheme',{URL});
assert.equal(themeFn({url:'https://chatgpt.com/'}),'chatgpt');
assert.equal(themeFn({url:'https://www.netflix.com/'}),'netflix');
assert.equal(themeFn({url:'https://flow.google.com/'}),'flow');
assert.equal(themeFn({url:'https://netflix.com.example.org/',name:'Netflix'}),'neutral');
assert.equal(themeFn({url:'not-a-url'}),'neutral');
console.log('Illustrated cards and local artwork fallback: OK');

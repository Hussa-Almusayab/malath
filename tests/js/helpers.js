const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const SITE = path.join(__dirname, '..', '..', 'site');
const read = (...p) => fs.readFileSync(path.join(SITE, ...p), 'utf8');
const bundle = () => JSON.parse(read('data', 'content.json'));
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));

async function boot(opts = {}) {
  const dom = new JSDOM(read('index.html'), {
    runScripts: 'outside-only', url: 'https://example.test/', pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
  });
  const data = opts.bundle || bundle();
  dom.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
  if (opts.breakStorage) Object.defineProperty(dom.window, 'localStorage', { get() { throw new Error('denied'); } });
  if (opts.beforeLoad) opts.beforeLoad(dom);
  dom.window.eval(read('app.js'));
  await tick();
  return dom;
}
const go = (dom, hash) => { dom.window.location.hash = hash; dom.window.Malath.route(); };
const doc = (dom) => dom.window.document;
const text = (dom) => doc(dom).getElementById('app').textContent;
const $$ = (dom, sel) => Array.from(doc(dom).querySelectorAll(sel));
const button = (dom, label) => $$(dom, 'button, a.btn').find((b) => b.textContent.trim() === label);

function passGate(dom) {
  const label = $$(dom, 'label[for="gate-answer"]')[0];
  if (!label) return;
  const m = label.textContent.match(/(\d+)\s*×\s*(\d+)/);
  doc(dom).getElementById('gate-answer').value = String(Number(m[1]) * Number(m[2]));
  button(dom, 'متابعة').click();
}
async function createProfile(dom, name, band) {
  go(dom, '#/kids/new');
  await tick();                  // let jsdom's asynchronous hashchange re-render finish first
  passGate(dom);
  doc(dom).getElementById('child-name').value = name;
  if (band) doc(dom).getElementById('band-' + band).checked = true;
  button(dom, 'إنشاء الفانوس').click();
  await tick();
  if (dom.window.location.hash === '#/kids') dom.window.Malath.route();   // success path only: keep error messages visible
}
function chooseProfile(dom, name) {
  go(dom, '#/kids/who');
  $$(dom, 'button.profile').find((b) => b.textContent.includes(name)).click();
}
// Play a story choosing, at every scene, the first choice whose level matches `level`.
function playStory(dom, id, level) {
  const story = bundle().kids.find((s) => s.id === id);
  go(dom, '#/kids');            // back to the list: starts every play from scene one
  go(dom, '#/kids/' + id);
  let scene = story.scenes[story.start];
  while (!scene.end) {
    const idx = scene.choices.findIndex((c) => c.level === level);
    $$(dom, 'button.opt')[idx].click();
    scene = story.scenes[scene.choices[idx].next];
  }
}
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem('malath.profiles.v1'));

module.exports = { boot, bundle, go, doc, text, $$, button, tick, passGate, createProfile, chooseProfile, playStory, stored };

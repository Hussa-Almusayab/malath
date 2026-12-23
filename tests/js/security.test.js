const test = require('node:test');
const assert = require('node:assert');
const { boot, bundle, go, text, $$, doc, button } = require('./helpers');

const EVIL = '<img src=x onerror=alert(1)>';

function poisoned() {
  const d = bundle();
  d.rescue[0].title = EVIL;
  Object.values(d.rescue[0].nodes).forEach((n) => {
    if (n.type === 'question') { n.text = EVIL; n.options.forEach((o) => { o.label = EVIL; }); }
    else { n.title = EVIL; n.now = [EVIL, EVIL]; n.references = [{ name: EVIL, kind: 'official', verified: true, verified_date: 'x', url: 'javascript:alert(1)' }]; }
  });
  d.kids[0].title = EVIL;
  d.kids[0].values = [{ text: EVIL, kind: 'hadith', source: EVIL, verified: true, verified_date: 'x' }];
  Object.values(d.kids[0].scenes).forEach((s) => {
    s.text = EVIL;
    if (s.choices) s.choices.forEach((c) => { c.label = EVIL; c.feedback = EVIL; });
    if (s.lesson) s.lesson = EVIL;
  });
  return d;
}

test('injected markup in content is shown as text, never parsed', async () => {
  const dom = await boot({ bundle: poisoned() });
  const baseline = $$(dom, 'img').length;
  const pages = ['#/rescue', `#/rescue/${poisoned().rescue[0].id}`, '#/kids'];
  pages.forEach((h) => { go(dom, h); });
  assert.ok(text(dom).length > 0);
  go(dom, '#/rescue');
  assert.ok(text(dom).includes(EVIL) || text(dom).includes('<img'));
  assert.strictEqual($$(dom, '#app img[src="x"]').length, 0);
  // walk into a result page and the story end page
  const flow = poisoned().rescue[0];
  Object.keys(flow.nodes).forEach((nid) => go(dom, `#/rescue/${flow.id}/${nid}`));
  assert.strictEqual($$(dom, '#app img[src="x"]').length, 0);
  assert.strictEqual($$(dom, 'a[href^="javascript"]').length, 0);
  go(dom, '#/kids');
  button(dom, 'العب كضيف (بلا حفظ)').click();
  const { playStory } = require('./helpers');
  const story = poisoned().kids[0];
  go(dom, '#/kids/' + story.id);
  let scene = story.scenes[story.start];
  while (!scene.end) { $$(dom, 'button.opt')[0].click(); scene = story.scenes[scene.choices[0].next]; }
  assert.strictEqual($$(dom, '#app img[src="x"]').length, 0);
  assert.ok($$(dom, 'img').length >= baseline - 1);
  assert.ok(playStory);
});

test('no element carries an inline event-handler attribute on any page', async () => {
  const dom = await boot();
  const pages = ['#/', '#/rescue', '#/rescue/account_hacked', '#/kids', '#/about', '#/kids/new', '#/nope'];
  pages.forEach((h) => {
    go(dom, h);
    $$(dom, '*').forEach((el) => {
      Array.from(el.attributes).forEach((a) => assert.ok(!/^on/i.test(a.name), `${h}: ${a.name}`));
    });
  });
});

test('external links are https-only and open safely', async () => {
  const dom = await boot();
  ['#/about', '#/rescue/account_hacked/r_whatsapp'].forEach((h) => {
    go(dom, h);
    $$(dom, '#app a[href^="http"]').forEach((a) => {
      assert.ok(a.getAttribute('href').startsWith('https://'));
      assert.ok(a.getAttribute('rel').includes('noopener'));
    });
  });
});

test('the app never writes outside its single storage key', async () => {
  const dom = await boot();
  const calls = [];
  const proto = Object.getPrototypeOf(dom.window.localStorage);
  const origSet = proto.setItem;
  proto.setItem = function (k, v) { calls.push(k); return origSet.call(this, k, v); };
  const { createProfile } = require('./helpers');
  await createProfile(dom, 'سارة');
  assert.ok(calls.length >= 1);
  calls.forEach((k) => assert.strictEqual(k, 'malath.profiles.v1'));
  assert.strictEqual(doc(dom).cookie, '');
});

const test = require('node:test');
const assert = require('node:assert');
const { boot, go, text, $$, doc, button, tick, passGate, createProfile, chooseProfile, playStory, stored } = require('./helpers');

test('no profiles yet: offers guest play or parent-created lanterns', async () => {
  const dom = await boot();
  go(dom, '#/kids');
  assert.ok(text(dom).includes('العب كضيف') && text(dom).includes('فانوس جديد'));
});

test('parental gate blocks a wrong answer', async () => {
  const dom = await boot();
  go(dom, '#/kids/new');
  doc(dom).getElementById('gate-answer').value = '1';
  button(dom, 'متابعة').click();
  assert.ok(text(dom).includes('الجواب غير صحيح'));
  assert.ok(!doc(dom).getElementById('child-name'));
});

test('create a lantern: stored locally with only the allowed fields', async () => {
  const dom = await boot();
  await createProfile(dom, 'سارة', 'b9_10');
  assert.ok(text(dom).includes('فانوس سارة'));
  const s = stored(dom);
  assert.strictEqual(s.v, 1);
  assert.strictEqual(s.profiles.length, 1);
  assert.deepStrictEqual(Object.keys(s.profiles[0]).sort(), ['band', 'id', 'name', 'progress']);
  assert.strictEqual(s.profiles[0].band, 'b9_10');
});

test('names are validated: empty, too long, full names and markup are rejected', async () => {
  const dom = await boot();
  for (const bad of ['', 'سارة محمد علي', '<b>x</b>', 'abcdefghijklm', 'ab$c']) {
    await createProfile(dom, bad);
    assert.ok(text(dom).includes('اكتب') || text(dom).includes('استخدمي') || text(dom).includes('الاسم طويل'), bad);
    assert.strictEqual(dom.window.localStorage.getItem('malath.profiles.v1'), null, bad);
  }
});

test('several children share one phone and switch with one tap', async () => {
  const dom = await boot();
  await createProfile(dom, 'سارة');
  await createProfile(dom, 'نور', 'b6_8');
  go(dom, '#/kids/who');
  assert.ok(text(dom).includes('سارة') && text(dom).includes('نور') && text(dom).includes('من يلعب الآن'));
  chooseProfile(dom, 'سارة');
  assert.ok(text(dom).includes('فانوس سارة'));
  chooseProfile(dom, 'نور');
  assert.ok(text(dom).includes('فانوس نور'));
});

test('progress is kept per child', async () => {
  const dom = await boot();
  await createProfile(dom, 'سارة');
  await createProfile(dom, 'نور');
  chooseProfile(dom, 'سارة');
  playStory(dom, 'check_news', 'best');
  chooseProfile(dom, 'نور');
  playStory(dom, 'check_news', 'risky');
  const s = stored(dom);
  assert.strictEqual(s.profiles.find((p) => p.name === 'سارة').progress.check_news.stars, 3);
  assert.strictEqual(s.profiles.find((p) => p.name === 'نور').progress.check_news.stars, 1);
  chooseProfile(dom, 'سارة');
  assert.ok(text(dom).includes('⭐⭐⭐'));
});

test('a better result raises the stars; a worse one never lowers them', async () => {
  const dom = await boot();
  await createProfile(dom, 'سارة');
  chooseProfile(dom, 'سارة');
  playStory(dom, 'screen_time', 'risky');
  playStory(dom, 'screen_time', 'best');
  playStory(dom, 'screen_time', 'risky');
  assert.strictEqual(stored(dom).profiles[0].progress.screen_time.stars, 3);
});

test('deleting a profile and all profiles needs confirmation', async () => {
  const dom = await boot();
  await createProfile(dom, 'سارة');
  await createProfile(dom, 'نور');
  go(dom, '#/kids/manage');
  passGate(dom);
  const del = () => $$(dom, 'button').find((b) => b.textContent === 'حذف' || b.textContent === 'تأكيد الحذف');
  del().click();
  assert.strictEqual(stored(dom).profiles.length, 2, 'first click only arms');
  del().click();
  assert.strictEqual(stored(dom).profiles.length, 1);
  const all = $$(dom, 'button').find((b) => b.textContent === 'حذف كل الملفات');
  all.click();
  $$(dom, 'button').find((b) => b.textContent === 'تأكيد حذف الكل').click();
  assert.strictEqual(stored(dom).profiles.length, 0);
});

test('guest play saves nothing', async () => {
  const dom = await boot();
  go(dom, '#/kids');
  button(dom, 'العب كضيف (بلا حفظ)').click();
  playStory(dom, 'check_news', 'best');
  assert.strictEqual(dom.window.localStorage.getItem('malath.profiles.v1'), null);
});

test('works (in memory) when browser storage is unavailable', async () => {
  const dom = await boot({ breakStorage: true });
  go(dom, '#/kids');
  assert.ok(text(dom).includes('لن تُحفظ الملفات'));
  go(dom, '#/kids/new');
  passGate(dom);
  doc(dom).getElementById('child-name').value = 'سارة';
  button(dom, 'إنشاء الفانوس').click();
  await tick();
  dom.window.Malath.route();
  assert.ok(text(dom).includes('فانوس سارة'));
});

test('tampered storage is sanitized and never executed', async () => {
  const evil = { v: 1, profiles: [
    { id: 'aabbccddeeff', name: '<img src=x onerror=alert(1)>', band: 'zzz', progress: {} },
    { id: 'aabbccddee11', name: 'ليلى', band: 'nope', progress: { check_news: { stars: 9 }, '<x>': { stars: 1 } } },
    { id: 'not hex', name: 'خطأ', band: '', progress: {} }] };
  const dom = await boot({ beforeLoad: (d) => d.window.localStorage.setItem('malath.profiles.v1', JSON.stringify(evil)) });
  go(dom, '#/kids/who');
  assert.ok(text(dom).includes('ليلى'));
  assert.ok(!text(dom).includes('onerror') && !text(dom).includes('خطأ'));
  assert.strictEqual($$(dom, '#app img[src="x"]').length, 0);
  chooseProfile(dom, 'ليلى');
  assert.ok(!text(dom).includes('⭐⭐⭐⭐'));
});

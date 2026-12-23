const test = require('node:test');
const assert = require('node:assert');
const { boot, bundle, go, text, $$, doc, button } = require('./helpers');

test('home shows the logo, both areas and the privacy chips', async () => {
  const dom = await boot();
  assert.ok(text(dom).includes('أحتاج مساعدة الآن'));
  assert.ok(text(dom).includes('ركن الأطفال'));
  assert.ok(text(dom).includes('الملفات على جهازك فقط'));
  assert.ok($$(dom, 'img.hero').length === 1);
});

test('every rescue path ends in a result with immediate steps', async () => {
  const dom = await boot();
  const flows = bundle().rescue;
  let results = 0;
  const walk = (flow, nid) => {
    go(dom, `#/rescue/${flow.id}/${nid}`);
    const node = flow.nodes[nid];
    if (node.type === 'question') {
      assert.strictEqual($$(dom, 'a.row.opt').length, node.options.length);
      node.options.forEach((o) => walk(flow, o.next));
    } else {
      results += 1;
      assert.ok(text(dom).includes('في أول 5 دقائق'), `${flow.id}:${nid}`);
      assert.ok(text(dom).includes(node.title));
    }
  };
  flows.forEach((f) => walk(f, f.start));
  assert.ok(results >= 8);
});

test('unverified official references show a warning badge', async () => {
  const data = bundle();
  const flow = data.rescue.find((f) => f.id === 'account_hacked');
  flow.nodes.r_bank.references.push({
    name: 'جهة تجريبية قيد التوثيق',
    kind: 'official',
    verified: false
  });
  const dom = await boot({ bundle: data });
  go(dom, '#/rescue/account_hacked/r_bank');
  assert.ok(text(dom).includes('تحقق من الموقع الرسمي'));
});

test('copied steps text contains the title and sections', async () => {
  const dom = await boot();
  const flow = bundle().rescue[0];
  const nid = Object.keys(flow.nodes).find((k) => flow.nodes[k].type === 'result');
  const t = dom.window.Malath.resultText(flow, flow.nodes[nid]);
  assert.ok(t.includes(flow.nodes[nid].title) && t.includes('في أول 5 دقائق') && t.includes('ما لا تفعلينه'));
});

test('kids stories are diverse (at least 3 domains) and listed for a guest', async () => {
  const dom = await boot();
  go(dom, '#/kids');
  button(dom, 'العب كضيف (بلا حفظ)').click();
  const labels = ['الأمان الرقمي', 'القيم والأخلاق', 'الخصوصية والاستئذان', 'الوقت والصحة'].filter((l) => text(dom).includes(l));
  assert.ok(labels.length >= 3, labels.join());
  assert.strictEqual($$(dom, 'a.row').length, bundle().kids.length);
});

test('parent summary reflects the choices', async () => {
  const dom = await boot();
  const story = bundle().kids[0];
  const M = dom.window.Malath;
  assert.ok(M.parentSummary(story, ['best', 'best'], 'نور').verdict.includes('ممتاز'));
  assert.ok(M.parentSummary(story, ['risky', 'risky'], '').verdict.includes('فرصة'));
  assert.ok(M.summaryText(M.parentSummary(story, ['best'], 'نور')).includes('الطفل: نور'));
  assert.strictEqual(M.starsFor(['best', 'best']), 3);
  assert.strictEqual(M.starsFor(['best', 'ok']), 2);
  assert.strictEqual(M.starsFor(['best', 'risky']), 1);
});

test('religious texts appear only when verified', async () => {
  const data = bundle();
  const story = data.kids.find((s) => s.id === 'check_news');
  story.values = [
    { text: 'نص موثّق للاختبار', kind: 'hadith', source: 'مصدر', verified: true, verified_date: '2026-12-01' },
    { text: 'نص غير موثّق للاختبار', kind: 'hadith', source: 'مصدر', verified: false }];
  const dom = await boot({ bundle: data });
  go(dom, '#/kids');
  button(dom, 'العب كضيف (بلا حفظ)').click();
  const { playStory } = require('./helpers');
  playStory(dom, 'check_news', 'best');
  assert.ok(text(dom).includes('نص موثّق للاختبار'));
  assert.ok(!text(dom).includes('نص غير موثّق للاختبار'));
  assert.ok(text(dom).includes('من قيمنا'));
});

test('about page states the privacy and verification rules', async () => {
  const dom = await boot();
  go(dom, '#/about');
  assert.ok(text(dom).includes('خصوصيتك') && text(dom).includes('الصدق والأمانة'));
});

test('unknown routes show a friendly page', async () => {
  const dom = await boot();
  go(dom, '#/nope');
  assert.ok(text(dom).includes('لم نجد هذه الصفحة'));
  assert.ok(doc(dom).querySelector('img.lantern'));
});

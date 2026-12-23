/* Dependency-free app. All content is rendered with textContent (never innerHTML).
   Child profiles live ONLY in this browser (localStorage) and are never sent anywhere. */
(function () {
  'use strict';

  var DATA = null;
  var root = null;
  var kidsState = null;
  var session = { activeId: null, guest: false, gateUntil: 0 };
  var STORE_KEY = 'malath.profiles.v1';
  var NAME_MAX = 12;
  var MAX_PROFILES = 5;
  var BANDS = { '': 'بدون تحديد', b6_8: '6 إلى 8', b9_10: '9 إلى 10', b11_12: '11 إلى 12' };
  var DOMAIN_LABEL = { digital: 'الأمان الرقمي', values: 'القيم والأخلاق', privacy: 'الخصوصية والاستئذان', wellbeing: 'الوقت والصحة' };
  var LEVEL_ICON = { best: '🌟', ok: '👍', risky: '⚠️' };
  var LEVEL_TEXT = { best: 'قرار ممتاز', ok: 'قرار جيد', risky: 'قرار يحتاج مراجعة' };
   var LEVEL_MOOD = { best: 'proud', ok: 'smile', risky: 'sad' };
  var MOOD_SAY = {
    proud: 'أحسنت! هذا قرار ذكي وآمن.',
    smile: 'جيد! لنواصل القصة معًا.',
    sad: 'انتبه يا بطل، هذا الخيار قد يسبب مشكلة.'
  };
  var memoryStore = null;
  var storageOk = true;

  /* ---------- helpers ---------- */
  function h(tag, props, kids) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function isHttps(u) { return typeof u === 'string' && u.indexOf('https://') === 0; }
  function isUnverified(r) { return (r.kind || 'official') === 'official' && !r.verified; }
  function toLatinDigits(s) { return String(s).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); }

  function view(title, nodes, area) {
    document.title = title + ' | ' + DATA.meta.app_name;
    document.body.classList.toggle('kids', area === 'kids');
    Array.prototype.forEach.call(document.querySelectorAll('nav a'), function (a) {
      if (a.getAttribute('data-area') === area) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    root.textContent = '';
    nodes.forEach(function (n) { if (n) root.appendChild(n); });
    root.focus();
    try { window.scrollTo(0, 0); } catch (e) { /* not available */ }
  }
  function link(text, href, cls) { return h('a', { class: cls || 'btn', href: href, text: text }); }
  function chip(t) { return h('li', { text: t }); }
  function card(icon, title, desc, href, cls) {
    return h('a', { class: 'card ' + cls, href: href }, [
      h('span', { class: 'icon', 'aria-hidden': 'true', text: icon }),
      h('span', { class: 'ct' }, [h('strong', { text: title }), h('span', { text: desc })])
    ]);
  }
  function emergency() {
    return h('div', { class: 'alert', role: 'note' }, [h('strong', { text: 'خطر مباشر؟ ' }),
      'اتصلي بأرقام الطوارئ الرسمية في منطقتك أولًا، ثم عودي إلى هنا.']);
  }
  function lanternImg(mood, size) {
    return h('img', { class: 'lantern', src: 'brand/lantern-' + (mood || 'smile') + '.png', alt: '', height: String(size || 96), 'aria-hidden': 'true' });
  }
  function guide(text, mood) { return h('div', { class: 'guide' }, [lanternImg(mood, 96), h('p', { class: 'bubble', text: text })]); }
  function stars(n) {
    return h('span', { class: 'stars', 'aria-label': n ? n + ' من 3 نجوم' : 'لم تُلعب بعد', text: n ? '⭐'.repeat(n) : '☆☆☆' });
  }
  function privacyNote() {
    return h('p', { class: 'small', text: 'تُحفظ ملفات الفانوس (الاسم والفئة العمرية وتقدّم القصص) على هذا الجهاز فقط، ولا تُرسل لأي مكان. يمكن حذفها في أي وقت من «إدارة الملفات».' });
  }

  /* ---------- texts ---------- */
  function resultText(flow, node) {
    var lines = [flow.title + ' - ' + node.title, ''];
    DATA.meta.sections.forEach(function (s) {
      var items = node[s[0]];
      if (items && items.length) {
        lines.push(s[1] + ':');
        items.forEach(function (i) { lines.push('  - ' + i); });
        lines.push('');
      }
    });
    if (node.references && node.references.length) {
      lines.push('جهات ومراجع:');
      node.references.forEach(function (r) {
        lines.push('  - ' + r.name + (isUnverified(r) ? ' (تحقق من الموقع الرسمي)' : ''));
      });
    }
    return lines.join('\n').replace(/\s+$/, '') + '\n';
  }
  function parentSummary(story, levels, childName) {
    var c = { best: 0, ok: 0, risky: 0 };
    levels.forEach(function (l) { c[l] += 1; });
    var total = levels.length, verdict;
    if (!total) verdict = 'لم يُجرَّب بعد';
    else if (c.risky === 0 && c.best >= total / 2) verdict = 'تصرّف ممتاز: اختار قرارات آمنة';
    else if (c.risky <= total / 2) verdict = 'جيد، ويحتاج إلى مراجعة بعض القرارات معًا';
    else verdict = 'فرصة للتعلّم: راجعوا القصة معًا بهدوء';
    return { title: story.title, child: childName || '', topics: story.topics, counts: c, verdict: verdict, prompts: story.parent_prompts };
  }
  function summaryText(s) {
    var lines = ['ملخص لولي الأمر: ' + s.title];
    if (s.child) lines.push('الطفل: ' + s.child);
    lines.push('', 'النتيجة: ' + s.verdict, '', 'المواضيع: ' + s.topics.join('، '), '', 'أسئلة للحديث معه بهدوء:');
    s.prompts.forEach(function (p) { lines.push('  - ' + p); });
    lines.push('', 'تذكير: لا نرسل أي معلومات عن طفلك إلى أي خادم.');
    return lines.join('\n') + '\n';
  }
  function starsFor(levels) {
    if (!levels.length) return 1;
    var risky = levels.filter(function (l) { return l === 'risky'; }).length;
    var best = levels.filter(function (l) { return l === 'best'; }).length;
    if (risky === 0 && best === levels.length) return 3;
    return risky === 0 ? 2 : 1;
  }

  function fallbackCopy(text) {
    var ta = h('textarea', { readonly: true, 'aria-hidden': 'true', class: 'offscreen' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function copyButton(getText, label) {
    var status = h('span', { class: 'status', role: 'status' });
    var btn = h('button', {
      type: 'button', class: 'btn secondary', text: label,
      onclick: function () { copyText(getText()).then(function (ok) { status.textContent = ok ? 'تم النسخ ✓' : 'تعذّر النسخ'; }); }
    });
    return h('div', { class: 'copyrow' }, [btn, status]);
  }

  /* ---------- child profiles (local only) ---------- */
  function emptyStore() { return { v: 1, profiles: [] }; }
  function cleanName(raw) {
    var n = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!n) return { error: 'اكتبي اسمًا للفانوس.' };
    if (n.length > NAME_MAX) return { error: 'الاسم طويل: حتى ' + NAME_MAX + ' حرفًا.' };
    if (n.split(' ').length > 2) return { error: 'اكتبي الاسم الأول أو لقبًا فقط، دون الاسم الكامل.' };
    if (!/^[\u0600-\u06FFA-Za-z0-9 ]+$/.test(n)) return { error: 'استخدمي حروفًا وأرقامًا فقط.' };
    return { value: n };
  }
  function sanitizeStore(s) {
    var out = emptyStore();
    if (!s || s.v !== 1 || !Array.isArray(s.profiles)) return out;
    s.profiles.slice(0, MAX_PROFILES).forEach(function (p) {
      if (!p || typeof p.id !== 'string' || !/^[a-f0-9]{8,16}$/.test(p.id)) return;
      var n = cleanName(p.name);
      if (n.error) return;
      var band = Object.prototype.hasOwnProperty.call(BANDS, p.band) ? p.band : '';
      var progress = {};
      if (p.progress && typeof p.progress === 'object') {
        Object.keys(p.progress).forEach(function (k) {
          var st = p.progress[k] && p.progress[k].stars;
          if (/^[a-z0-9_]+$/.test(k) && (st === 1 || st === 2 || st === 3)) progress[k] = { stars: st };
        });
      }
      out.profiles.push({ id: p.id, name: n.value, band: band, progress: progress });
    });
    return out;
  }
  function readStore() {
    var raw = null;
    if (storageOk) {
      try { raw = window.localStorage.getItem(STORE_KEY); } catch (e) { storageOk = false; }
    }
    if (!storageOk) { if (!memoryStore) memoryStore = emptyStore(); return memoryStore; }
    if (!raw) return emptyStore();
    try { return sanitizeStore(JSON.parse(raw)); } catch (e) { return emptyStore(); }
  }
  function writeStore(s) {
    if (storageOk) {
      try { window.localStorage.setItem(STORE_KEY, JSON.stringify(s)); return; } catch (e) { storageOk = false; }
    }
    memoryStore = s;
  }
  function randomId() {
    var bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function activeProfile(store) {
    if (!session.activeId) return null;
    for (var i = 0; i < store.profiles.length; i++) if (store.profiles[i].id === session.activeId) return store.profiles[i];
    return null;
  }

  /* parental gate: needed to create/delete profiles */
  function withGate(next) {
    if (Date.now() < session.gateUntil) return next();
    var a = 12 + Math.floor(Math.random() * 8), b = 6 + Math.floor(Math.random() * 4);
    var input = h('input', { id: 'gate-answer', class: 'field', type: 'text', inputmode: 'numeric', autocomplete: 'off' });
    var msg = h('p', { class: 'notice', role: 'alert', hidden: true });
    function check() {
      var typed = parseInt(toLatinDigits(input.value).replace(/\D/g, ''), 10);
      if (typed === a * b) { session.gateUntil = Date.now() + 120000; next(); }
      else { msg.hidden = false; msg.textContent = 'الجواب غير صحيح. هذه الخطوة للأهل فقط.'; }
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
    view('للأهل فقط', [
      h('h1', { text: '🔒 للأهل فقط' }),
      h('p', { text: 'لحماية الأطفال، أجيبي عن هذا السؤال للمتابعة:' }),
      h('label', { for: 'gate-answer', class: 'lead', text: 'كم يساوي ' + a + ' × ' + b + '؟' }),
      input, msg,
      h('div', { class: 'actions' }, [h('button', { type: 'button', class: 'btn', text: 'متابعة', onclick: check }), link('إلغاء', '#/kids', 'btn secondary')])
    ], 'kids');
  }

  /* ---------- views ---------- */
  function notFound() {
    view('غير موجود', [h('h1', { text: 'لم نجد هذه الصفحة' }), guide('لم أجد هذه الصفحة!', 'sad'), link('العودة إلى الرئيسية', '#/')], '');
  }
  function home() {
    var m = DATA.meta;
    view(m.app_name, [
      h('img', { class: 'hero', src: 'brand/logo-full.png', alt: m.app_name, height: '150' }),
      h('h1', { text: m.app_name }),
      h('p', { class: 'lead', text: m.tagline }),
      emergency(),
      h('div', { class: 'cards' }, [
        card('🆘', 'أحتاج مساعدة الآن', 'خطوات مرتبة بعد اختراق حساب أو احتيال أو رابط مشبوه.', '#/rescue', 'rescue'),
        card('🏮', 'ركن الأطفال', 'قصص قصيرة (8 إلى 12 سنة) تعلّم القرار الصحيح، مع ملخص للأهل.', '#/kids', 'kids')
      ]),
      h('ul', { class: 'chips' }, [chip('بلا حسابات'), chip('بلا تتبّع'), chip('الملفات على جهازك فقط'), chip('يعمل دون إنترنت بعد أول زيارة')])
    ], '');
  }
  function refItem(r) {
    var kids = [];
    if (isHttps(r.url)) kids.push(h('a', { href: r.url, rel: 'noopener noreferrer', target: '_blank', text: r.name }));
    else kids.push(r.name);
    if (isUnverified(r)) kids.push(h('span', { class: 'badge warn', text: 'تحقق من الموقع الرسمي' }));
    else if (r.verified && r.verified_date) kids.push(h('span', { class: 'badge ok', text: 'موثّق: ' + r.verified_date }));
    return h('li', {}, kids);
  }
  function rescueList() {
    view('أحتاج مساعدة الآن', [
      h('h1', { text: '🆘 أحتاج مساعدة الآن' }), emergency(),
      h('p', { text: 'اختاري ما يناسب حالتك:' }),
      h('div', { class: 'list' }, DATA.rescue.map(function (f) {
        return h('a', { class: 'row', href: '#/rescue/' + f.id }, [
          h('span', { class: 'icon', 'aria-hidden': 'true', text: f.icon || '•' }),
          h('span', { class: 'ct' }, [h('strong', { text: f.title }), h('span', { text: f.intro || '' })])
        ]);
      }))
    ], 'rescue');
  }
  function rescueNode(flowId, nodeId) {
    var flow = byId(DATA.rescue, flowId);
    if (!flow) return notFound();
    var node = flow.nodes[nodeId || flow.start];
    if (!node) return notFound();
    if (node.type === 'question') {
      return view(flow.title, [
        h('p', { class: 'lead', text: flow.title }),
        h('h1', { text: node.text }),
        h('div', { class: 'list' }, node.options.map(function (o) {
          return h('a', { class: 'row opt', href: '#/rescue/' + flow.id + '/' + o.next }, [h('strong', { text: o.label })]);
        })),
        h('p', {}, [link('ابدئي من جديد', '#/rescue/' + flow.id, 'textlink')])
      ], 'rescue');
    }
    var sections = DATA.meta.sections.map(function (s) {
      var items = node[s[0]];
      if (!items || !items.length) return null;
      return h('section', { class: 'step ' + s[0] }, [h('h2', { text: s[1] }), h('ul', {}, items.map(function (i) { return h('li', { text: i }); }))]);
    });
    var refs = node.references && node.references.length
      ? h('section', { class: 'refs' }, [h('h2', { text: 'جهات ومراجع' }), h('ul', {}, node.references.map(refItem))]) : null;
    view(node.title, [
      h('p', { class: 'lead', text: flow.title }), h('h1', { text: node.title }),
      h('p', { text: 'تنفّسي. الخطوات التالية مرتبة، وابدئي بأولها.' })
    ].concat(sections, [refs, copyButton(function () { return resultText(flow, node); }, 'نسخ الخطوات'),
      h('div', { class: 'actions' }, [link('ابدئي من جديد', '#/rescue/' + flow.id, 'btn secondary'), link('الرئيسية', '#/', 'btn secondary')])]), 'rescue');
  }

  function whoView(store) {
    var nodes = [h('h1', { text: '🏮 ركن الأطفال' })];
    if (!storageOk) nodes.push(h('p', { class: 'notice', text: 'لن تُحفظ الملفات في هذا المتصفح (التخزين غير متاح)، وستُحذف عند إغلاق الصفحة.' }));
    if (!store.profiles.length) {
      nodes.push(guide('أنا فانوس! سأضيء لك الطريق. هل نبدأ؟', 'smile'));
      nodes.push(h('p', { text: 'يستطيع الأهل إنشاء «فانوس» لكل طفل باسم يختاره (الاسم الأول أو لقب). تبقى الملفات على هذا الجهاز فقط.' }));
    } else {
      nodes.push(h('p', { class: 'lead', text: 'من يلعب الآن؟' }));
    }
    nodes.push(h('div', { class: 'profiles' }, store.profiles.map(function (p) {
      return h('button', {
        type: 'button', class: 'profile',
        onclick: function () { session.activeId = p.id; session.guest = false; kidsHome(); }
      }, [lanternImg('smile', 72), h('strong', { text: p.name }), h('span', { text: p.band ? 'عمر ' + BANDS[p.band] : '' })]);
    })));
    nodes.push(h('div', { class: 'actions' }, [
      h('button', { type: 'button', class: 'btn secondary', text: 'العب كضيف (بلا حفظ)', onclick: function () { session.guest = true; session.activeId = null; kidsHome(); } }),
      link('➕ فانوس جديد (للأهل)', '#/kids/new', 'btn'),
      store.profiles.length ? link('⚙️ إدارة الملفات (للأهل)', '#/kids/manage', 'btn secondary') : null
    ]));
    nodes.push(privacyNote());
    view('ركن الأطفال', nodes, 'kids');
  }
  function storiesView(store, p) {
    kidsState = null;
    var name = p ? p.name : null;
    view('ركن الأطفال', [
      h('h1', { text: name ? '🏮 فانوس ' + name : '🏮 ركن الأطفال' }),
      guide(name ? 'مرحبًا يا ' + name + '! اختر قصتك، وأنا معك.' : 'مرحبًا! أنت تلعب كضيف، ولن نحفظ تقدّمك.', 'smile'),
      h('div', { class: 'list' }, DATA.kids.map(function (s) {
        var st = p && p.progress[s.id] ? p.progress[s.id].stars : 0;
        return h('a', { class: 'row', href: '#/kids/' + s.id }, [
          h('span', { class: 'icon', 'aria-hidden': 'true', text: s.icon || '📖' }),
          h('span', { class: 'ct' }, [h('strong', { text: s.title }), h('span', { text: DOMAIN_LABEL[s.domain] + (s.reviewed ? '' : ' · قيد المراجعة التربوية') })]),
          p ? stars(st) : null
        ]);
      })),
      h('div', { class: 'actions' }, [link('غيّري اللاعب', '#/kids/who', 'btn secondary')])
    ], 'kids');
  }
  function kidsHome() {
    var store = readStore();
    var p = activeProfile(store);
    if (session.activeId && !p) session.activeId = null;
    if (p || session.guest) return storiesView(store, p);
    return whoView(store);
  }
  function newProfileView() {
    var store = readStore();
    if (store.profiles.length >= MAX_PROFILES) {
      return view('فانوس جديد', [h('h1', { text: 'وصلتِ إلى الحد الأقصى' }),
        h('p', { text: 'يمكن إنشاء ' + MAX_PROFILES + ' ملفات على الجهاز. احذفي ملفًا من «إدارة الملفات».' }),
        link('إدارة الملفات', '#/kids/manage', 'btn')], 'kids');
    }
    var nameInput = h('input', { id: 'child-name', class: 'field', type: 'text', maxlength: String(NAME_MAX), autocomplete: 'off' });
    var error = h('p', { class: 'notice', role: 'alert', hidden: true });
    var radios = Object.keys(BANDS).map(function (k) {
      var id = 'band-' + (k || 'none');
      return h('label', { class: 'radio', for: id }, [h('input', { type: 'radio', name: 'band', id: id, value: k, checked: k === '' }), ' ' + BANDS[k]]);
    });
    function create() {
      var r = cleanName(nameInput.value);
      if (r.error) { error.hidden = false; error.textContent = r.error; return; }
      var band = '';
      radios.forEach(function (l) { var i = l.querySelector('input'); if (i.checked) band = i.value; });
      var s = readStore();
      if (s.profiles.length >= MAX_PROFILES) return;
      var p = { id: randomId(), name: r.value, band: band, progress: {} };
      s.profiles.push(p);
      writeStore(s);
      session.activeId = p.id; session.guest = false;
      if (location.hash === '#/kids') kidsHome(); else location.hash = '#/kids';
    }
    nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') create(); });
    view('فانوس جديد', [
      h('p', {}, [link('رجوع', '#/kids', 'textlink')]),
      h('h1', { text: '🏮 فانوس جديد' }),
      guide('سمِّني! اختاري اسمًا أحبّه.', 'smile'),
      h('label', { for: 'child-name', class: 'lead', text: 'اسم الفانوس: الاسم الأول أو لقب يحبه الطفل. لا تكتبي الاسم الكامل.' }),
      nameInput, error,
      h('p', { class: 'lead', text: 'الفئة العمرية (اختيارية):' }),
      h('div', {}, radios),
      h('div', { class: 'actions' }, [h('button', { type: 'button', class: 'btn', text: 'إنشاء الفانوس', onclick: create })]),
      privacyNote()
    ], 'kids');
  }
  function armed(label, confirmLabel, action, cls) {
    var btn = h('button', { type: 'button', class: cls || 'btn danger', text: label });
    btn.addEventListener('click', function () {
      if (btn.getAttribute('data-armed') === '1') action();
      else { btn.setAttribute('data-armed', '1'); btn.textContent = confirmLabel; }
    });
    return btn;
  }
  function manageView() {
    var store = readStore();
    var rows = store.profiles.map(function (p) {
      var done = Object.keys(p.progress).length;
      return h('div', { class: 'row static' }, [lanternImg('smile', 56),
        h('span', { class: 'ct' }, [h('strong', { text: p.name }), h('span', { text: (p.band ? 'عمر ' + BANDS[p.band] + ' · ' : '') + 'قصص لُعبت: ' + done })]),
        armed('حذف', 'تأكيد الحذف', function () {
          var s = readStore();
          s.profiles = s.profiles.filter(function (x) { return x.id !== p.id; });
          writeStore(s);
          if (session.activeId === p.id) session.activeId = null;
          manageView();
        })]);
    });
    view('إدارة الملفات', [
      h('p', {}, [link('رجوع', '#/kids', 'textlink')]),
      h('h1', { text: '⚙️ إدارة الملفات' }),
      store.profiles.length ? h('div', { class: 'list' }, rows) : h('p', { text: 'لا توجد ملفات محفوظة.' }),
      store.profiles.length ? h('div', { class: 'actions' }, [armed('حذف كل الملفات', 'تأكيد حذف الكل', function () {
        writeStore(emptyStore()); session.activeId = null; manageView();
      })]) : null,
      privacyNote()
    ], 'kids');
  }

  function kidsPlay(storyId) {
    var story = byId(DATA.kids, storyId);
    if (!story) return notFound();
    var store = readStore();
    var p = activeProfile(store);
    if (!p && !session.guest) return kidsHome();
    if (!kidsState || kidsState.id !== storyId) kidsState = { id: storyId, scene: story.start, levels: [], feedback: null, recorded: false };
    var scene = story.scenes[kidsState.scene];
    var name = p ? p.name : '';
    var nodes = [h('p', {}, [link('رجوع إلى القصص', '#/kids', 'textlink')]), h('h1', { text: (story.icon || '') + ' ' + story.title })];
    if (!story.reviewed) nodes.push(h('p', { class: 'notice', text: 'محتوى تجريبي قيد المراجعة التربوية.' }));
    var totalSteps = Object.keys(story.scenes).filter(function (k) { return !story.scenes[k].end; }).length;
var currentStep = Math.min(kidsState.levels.length + 1, totalSteps);
if (!scene.end) {
  nodes.push(h('p', { class: 'small', text: '📍 التقدّم في القصة: الموقف ' + currentStep + ' من ' + totalSteps }));
}
    var mood = 'smile';
    if (kidsState.feedback) {
      var f = kidsState.feedback;
      mood = LEVEL_MOOD[f.level];
      nodes.push(h('div', { class: 'feedback ' + f.level, role: 'status' }, [h('strong', { text: LEVEL_ICON[f.level] + ' ' + LEVEL_TEXT[f.level] + ': ' }), f.text]));
    }
    if (scene.end) {
      if (p && !kidsState.recorded) {
        var st = starsFor(kidsState.levels), s2 = readStore();
        s2.profiles.forEach(function (x) {
          if (x.id === p.id) { var cur = x.progress[story.id] ? x.progress[story.id].stars : 0; if (st > cur) x.progress[story.id] = { stars: st }; }
        });
        writeStore(s2);
        kidsState.recorded = true;
      }
      var summary = parentSummary(story, kidsState.levels, name);
      nodes.push(h('p', { class: 'scene', text: scene.text }), guide(scene.lesson, 'proud'));
      nodes.push(h('div', {}, [stars(starsFor(kidsState.levels))]));
      var shown = (story.values || []).filter(function (v) { return v.verified === true; });
      if (shown.length) {
        nodes.push(h('h2', { text: 'من قيمنا' }));
        shown.forEach(function (v) { nodes.push(h('blockquote', { class: 'value' }, [h('p', { text: v.text }), h('cite', { text: v.source })])); });
      }
      nodes.push(h('section', { class: 'sandbox' }, [
        h('h2', { text: 'ملخص لولي الأمر' }),
        name ? h('p', { text: 'الطفل: ' + name }) : null,
        h('p', { text: summary.verdict }),
        h('p', { text: 'المواضيع: ' + summary.topics.join('، ') }),
        h('h2', { text: 'أسئلة للحديث بهدوء' }),
        h('ul', {}, summary.prompts.map(function (q) { return h('li', { text: q }); })),
        copyButton(function () { return summaryText(summary); }, 'نسخ الملخص')
      ]));
      nodes.push(h('div', { class: 'actions' }, [
        h('button', { type: 'button', class: 'btn', text: 'العب القصة من جديد', onclick: function () { kidsState = null; kidsPlay(storyId); } }),
        link('قصص أخرى', '#/kids', 'btn secondary')]));
    } else {
      if (!kidsState.feedback) nodes.push(guide(name ? 'هيا نبدأ يا ' + name + '!' : 'هيا نبدأ!', 'smile'));
else nodes.push(guide(MOOD_SAY[mood], mood));
      nodes.push(h('p', { class: 'scene', text: scene.text }));
      nodes.push(h('div', { class: 'list' }, scene.choices.map(function (c) {
        return h('button', {
          type: 'button', class: 'row opt',
          onclick: function () {
            kidsState.levels.push(c.level);
            kidsState.feedback = { level: c.level, text: c.feedback };
            kidsState.scene = c.next;
            kidsPlay(storyId);
          }
        }, [h('strong', { text: c.label })]);
      })));
    }
    view(story.title, nodes, 'kids');
  }

  function about() {
    var items = function (arr) { return h('ul', {}, arr.map(function (t) { return h('li', { text: t }); })); };
    var nodes = [
      h('h1', { text: 'عن ' + DATA.meta.app_name }), h('p', { text: DATA.meta.tagline }),
      h('h2', { text: 'رسالتنا' }),
      items(['إعانة الأسرة بخطوات هادئة وواضحة عند الاختراق والاحتيال.',
        'تربية الأطفال على القرار الصحيح، منطلقين من قيم الإسلام: الصدق والأمانة والإحسان والتثبّت.',
        'النصوص الشرعية تُعرض بعد توثيقها من مصدر موثوق فقط.']),
      h('h2', { text: 'خصوصيتك' }),
      items(['لا حسابات ولا تسجيل دخول، ولا ملفات تعريف ارتباط (Cookies) ولا أدوات تتبع.',
        'كل شيء يعمل في متصفحك، ولا نرسل ما تختارينه لأي خادم.',
        'ملفات الفانوس (اسم مستعار وفئة عمرية وتقدّم القصص) تبقى على هذا الجهاز فقط، ويمكن حذفها بوابة الأهل.']),
      h('h2', { text: 'كيف نتحقق من المعلومات؟' }),
      items(['كل جهة أو رقم رسمي يُوثَّق بمصدر رسمي وتاريخ تحقق.',
        'ما لم يُوثَّق بعد يظهر بتنبيه «تحقق من الموقع الرسمي»، فلا تعتمدي عليه وحده.',
        'قصص الأطفال تُراجع من مختصين قبل النشر العام.']),
      h('h2', { text: 'تنبيه' }), h('p', { text: DATA.meta.disclaimer })
    ];
    if (isHttps(DATA.meta.issues_url)) {
      nodes.push(h('h2', { text: 'اقتراح أو تصحيح' }),
        h('p', {}, [h('a', { href: DATA.meta.issues_url, rel: 'noopener noreferrer', target: '_blank', text: 'اكتبي لنا ملاحظتك' })]));
    }
    view('عن المشروع', nodes, 'about');
  }

  function route() {
    if (!DATA) return;
    var parts;
    try { parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); }
    catch (e) { return notFound(); }
    var area = parts[0];
    if (!area) return home();
    if (area === 'rescue') return parts[1] ? rescueNode(parts[1], parts[2]) : rescueList();
    if (area === 'about') return about();
    if (area === 'kids') {
      var sub = parts[1];
      if (!sub) return kidsHome();
      if (sub === 'who') { session.activeId = null; session.guest = false; return whoView(readStore()); }
      if (sub === 'new') return withGate(newProfileView);
      if (sub === 'manage') return withGate(manageView);
      return kidsPlay(sub);
    }
    return notFound();
  }

  function registerWorker() {
    var secure = location.protocol === 'https:' || location.hostname === 'localhost';
    if ('serviceWorker' in navigator && secure) navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ });
  }
  function init() {
    root = document.getElementById('app');
    fetch('data/content.json')
      .then(function (r) { if (!r.ok) throw new Error('load'); return r.json(); })
      .then(function (d) {
        DATA = d;
        var brand = document.getElementById('brand-name');
        if (brand) brand.textContent = d.meta.app_name;
        window.addEventListener('hashchange', route);
        route();
      })
      .catch(function () {
        root.textContent = '';
        root.appendChild(h('p', { class: 'alert', text: 'تعذّر تحميل المحتوى. تحقق من اتصالك ثم أعيدي المحاولة.' }));
      });
    registerWorker();
  }

  window.Malath = { route: route, resultText: resultText, parentSummary: parentSummary, summaryText: summaryText,
    cleanName: cleanName, starsFor: starsFor, sanitizeStore: sanitizeStore, h: h };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

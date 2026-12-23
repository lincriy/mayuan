(function () {
  'use strict';

  var SUBJECTS = [
    {
      id: 'mayuan', name: '马原', title: '马原刷题', kicker: '马克思主义基本原理', desc: '期中作业 · 期末作业',
      groups: [
        {
          name: '期中作业', kind: 'chap',
          chapters: [
            { id: 'hw_dl', name: '导论' },
            { id: 'hw_c1', name: '第一章' },
            { id: 'hw_c2', name: '第二章' },
            { id: 'hw_c3', name: '第三章' }
          ]
        },
        {
          name: '期末作业', kind: 'chap',
          chapters: [
            { id: 'c4', name: '第四章' },
            { id: 'c5', name: '第五章' },
            { id: 'c6', name: '第六章' },
            { id: 'c7', name: '第七章' }
          ]
        }
      ]
    },
    {
      id: 'db', name: '数据库', title: '数据库刷题', kicker: '数据库原理及应用', desc: '第一至八章',
      groups: [
        {
          name: '按章节练习', kind: 'chap',
          chapters: [
            { id: 'db1', name: '第一章' },
            { id: 'db2', name: '第二章' },
            { id: 'db3', name: '第三章' },
            { id: 'db4', name: '第四章' },
            { id: 'db5', name: '第五章' },
            { id: 'db6', name: '第六章' },
            { id: 'db7', name: '第七章' },
            { id: 'db8', name: '第八章' }
          ]
        }
      ]
    }
  ];

  var SUBJ_MAP = {};
  var CH_MAP = {};
  var ALLCH = [];
  SUBJECTS.forEach(function (s) {
    SUBJ_MAP[s.id] = s;
    s.groups.forEach(function (g) {
      g.chapters.forEach(function (c) {
        c.subject = s.id;
        c.groupName = g.name;
        CH_MAP[c.id] = c;
        ALLCH.push(c);
      });
    });
  });

  var TYPE = { s: '单选题', m: '多选题', j: '判断题', b: '填空题' };
  var LETTER = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  var KEY = 'mayuan.v2.';

  function load(k, d) {
    try { var v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; }
    catch (e) { return d; }
  }
  function save(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fmtTime(ms) {
    var s = Math.round(ms / 1000);
    if (s < 60) return s + ' 秒';
    return Math.floor(s / 60) + ' 分 ' + (s % 60) + ' 秒';
  }

  var custom = load('custom', []);
  var stats = load('stats', {});
  var wrong = load('wrong', []);
  var fav = load('fav', []);
  var savedSessions = load('sessions', {});
  var settings = Object.assign({ autoNext: false, shuffle: true, theme: '' }, load('settings', {}));
  save('settings', settings);

  var activeSubject = load('subject', 'mayuan');
  if (!SUBJ_MAP[activeSubject]) activeSubject = 'mayuan';

  var all = [];
  var MAP = new Map();
  function refresh() {
    all = (window.QB_ZUOYE || [])
      .concat(window.QB_MAYUAN47 || [])
      .concat(window.QB_DB || [])
      .concat(custom);
    MAP = new Map(all.map(function (q) { return [q.id, q]; }));
    wrong = wrong.filter(function (id) { return MAP.has(id); });
    fav = fav.filter(function (id) { return MAP.has(id); });
  }
  refresh();

  function sessionKey(ch, subject) { return (subject || activeSubject) + ':' + ch; }
  function persistSession() {
    if (!session) return;
    savedSessions[sessionKey(session.ch, session.subject)] = session;
    save('sessions', savedSessions);
  }
  function removeSavedSession(ch, subject) {
    delete savedSessions[sessionKey(ch, subject)];
    save('sessions', savedSessions);
  }
  function resumableSession(ch, subject) {
    var s = savedSessions[sessionKey(ch, subject)];
    if (!s || !Array.isArray(s.list) || !s.list.length) return null;
    if (s.subject !== activeSubject) return null;
    var list = s.list.filter(function (e) { return MAP.has(e.qid); });
    if (!list.length) return null;
    s.list = list;
    if (typeof s.idx !== 'number' || s.idx < 0) s.idx = 0;
    if (s.idx >= list.length) s.idx = list.length - 1;
    s.answers = s.answers || {};
    s.picks = s.picks || {};
    s.blanks = s.blanks || {};
    s.start = s.start || Date.now();
    return s;
  }
  function savedProgressNote(ch) {
    var s = savedSessions[sessionKey(ch, activeSubject)];
    if (!s || !s.list || !s.list.length) return '';
    var answered = Object.keys(s.answers || {}).length;
    if (!s.idx && !answered) return '';
    var cur = Math.min((s.idx || 0) + 1, s.list.length);
    return '继续第 ' + cur + ' 题';
  }

  var main = $('#main');
  var bar = $('#bar');
  var backBtn = $('#backBtn');
  var ui = { view: 'home', stem: false };
  var session = null;
  var last = null;

  function curSubject() { return SUBJ_MAP[activeSubject] || SUBJECTS[0]; }
  function subjectOf(q) { var c = CH_MAP[q.ch]; return c ? c.subject : null; }
  function chapterName(id) {
    return CH_MAP[id] ? CH_MAP[id].name : '全部';
  }
  function subjectQuestions(sid) {
    sid = sid || activeSubject;
    return all.filter(function (q) { return subjectOf(q) === sid; });
  }
  function subjectChapters(sid) {
    sid = sid || activeSubject;
    var out = [];
    SUBJECTS.forEach(function (s) {
      if (s.id !== sid) return;
      s.groups.forEach(function (g) {
        g.chapters.forEach(function (c) { out.push(c); });
      });
    });
    return out;
  }
  function typeSummary(list) {
    var n = { s: 0, m: 0, j: 0, b: 0 };
    list.forEach(function (q) { if (n[q.t] != null) n[q.t]++; });
    var parts = [];
    if (n.s) parts.push('单选 ' + n.s);
    if (n.m) parts.push('多选 ' + n.m);
    if (n.j) parts.push('判断 ' + n.j);
    if (n.b) parts.push('填空 ' + n.b);
    return parts.join(' · ');
  }
  function staticAns(q) {
    if (q.t === 'b') {
      return (q.ans || []).map(function (x, i) {
        return (q.ans.length > 1 ? '第' + (i + 1) + '空：' : '') + x;
      }).join('；');
    }
    return q.a.map(function (i) {
      return q.t === 'j' ? q.o[i] : (LETTER[i] ? LETTER[i] + '. ' : '') + q.o[i];
    }).join('；');
  }
  function blankNorm(s) {
    return String(s == null ? '' : s).trim()
      .replace(/[‘’“”"]/g, "'")
      .replace(/[；;]+$/, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([=<>(),.*])\s*/g, '$1')
      .toLowerCase();
  }
  function blankMatch(input, answer) {
    return blankNorm(input) === blankNorm(answer);
  }
  function chosenText(q, sel) {
    if (q.t === 'b') {
      return (sel || []).map(function (v, i) {
        return ((sel || []).length > 1 ? '第' + (i + 1) + '空：' : '') + v;
      }).join('；') || '未作答';
    }
    return (sel || []).map(function (i) { return q.o[i]; }).join('；') || '未作答';
  }
  function templateBlock(q) {
    return q.tpl ? '<pre class="blank-tpl">' + esc(q.tpl) + '</pre>' : '';
  }
  function optionListHtml(q) {
    if (!q.oa || !q.oa.length) return '';
    var items = q.o.map(function (opt, i) {
      var ok = q.a.indexOf(i) >= 0;
      var why = q.oa[i] || (ok ? '正确选项。' : '错误选项。');
      return '<li class="' + (ok ? 'ok' : 'bad') + '">' +
        '<span class="mark">' + (ok ? '✓' : '✗') + '</span>' +
        '<div><b>' + LETTER[i] + '. ' + esc(opt) + '</b><span class="why">' + esc(why) + '</span></div></li>';
    }).join('');
    return '<div class="ex-block"><div class="ex-h">逐项解析</div><ul class="oa-list">' + items + '</ul></div>';
  }
  function detailHtml(q) {
    var parts = [];
    if (q.tpl) parts.push('<div class="ex-block"><div class="ex-h">题目模板</div>' + templateBlock(q) + '</div>');
    if (q.qe) parts.push('<div class="ex-block"><div class="ex-h">题目在问什么</div><div class="ex-text">' + esc(q.qe) + '</div></div>');
    parts.push(optionListHtml(q));
    parts.push('<div class="ex-block"><div class="ex-h">答案解析</div><div class="ex-text">' + esc(q.e || '暂无解析') + '</div></div>');
    if (q.src || q.kp) {
      parts.push('<div class="ex-meta">' + (q.kp ? '知识点：' + esc(q.kp) : '') +
        (q.kp && q.src ? '<br>' : '') + (q.src ? '来源：' + esc(q.src) : '') + '</div>');
    }
    return parts.join('');
  }

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  /* ---------- theme ---------- */
  function applyTheme() {
    var t = settings.theme;
    if (!t) t = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  }
  function applySubjectChrome() {
    document.documentElement.setAttribute('data-subject', activeSubject);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', activeSubject === 'db' ? '#0f766e' : '#2563eb');
  }
  applyTheme();
  applySubjectChrome();

  /* ---------- stats ---------- */
  function accOf(list) {
    var r = 0, w = 0;
    list.forEach(function (q) {
      var st = stats[q.id];
      if (st) { r += st.r || 0; w += st.w || 0; }
    });
    return { r: r, w: w, pct: r + w ? Math.round(r * 100 / (r + w)) : 0 };
  }
  function doneOf(list) {
    return list.filter(function (q) { return stats[q.id]; }).length;
  }
  function scopedWrongIds() {
    return wrong.filter(function (id) {
      var q = MAP.get(id);
      return q && subjectOf(q) === activeSubject;
    });
  }
  function scopedFavIds() {
    return fav.filter(function (id) {
      var q = MAP.get(id);
      return q && subjectOf(q) === activeSubject;
    });
  }

  /* ---------- navigation ---------- */
  var TITLES = {
    quiz: ['练习', ''],
    result: ['本轮结果', '看看错在哪'],
    wrong: ['错题本', '答对后自动移出'],
    fav: ['收藏夹', '标记过的重点题'],
    import: ['导入题目', '粘贴自己的题库'],
    settings: ['设置', '偏好与记录']
  };
  function go(view) {
    ui.view = view;
    var cs = curSubject();
    var t = view === 'home' ? [cs.title, cs.desc] : (TITLES[view] || [cs.title, cs.desc]);
    $('#barTitle').textContent = t[0];
    var sub = t[1];
    if (view === 'quiz' && session) sub = modeName(session.ch);
    $('#barSub').textContent = sub;
    backBtn.hidden = view === 'home';
    applySubjectChrome();
    render();
    window.scrollTo(0, 0);
  }
  function modeName(ch) {
    if (ch === 'wrong') return '错题重练';
    if (ch === 'fav') return '收藏练习';
    if (ch === 'all') return '随机练全部';
    return chapterName(ch) + ' · 顺序';
  }
  function render(keepScroll) {
    var y = window.scrollY;
    if (ui.view === 'home') main.innerHTML = viewHome();
    else if (ui.view === 'quiz') main.innerHTML = viewQuiz();
    else if (ui.view === 'result') main.innerHTML = viewResult();
    else if (ui.view === 'wrong') main.innerHTML = viewWrong();
    else if (ui.view === 'fav') main.innerHTML = viewFav();
    else if (ui.view === 'import') main.innerHTML = viewImport();
    else if (ui.view === 'settings') main.innerHTML = viewSettings();
    if (keepScroll) window.scrollTo(0, y);
    bar.classList.toggle('scrolled', window.scrollY > 4);
  }

  /* ---------- home ---------- */
  function chapCard(c) {
    var list = all.filter(function (q) { return q.ch === c.id; });
    var a = accOf(list);
    var d = doneOf(list);
    var sub = c.sub || typeSummary(list);
    var note = savedProgressNote(c.id);
    return '<button class="chap" data-act="start" data-ch="' + c.id + '">' +
      '<span class="chap-h"><span class="chap-name">' + esc(c.name) + '</span>' +
      '<span class="chap-n">' + list.length + ' 题</span></span>' +
      '<span class="chap-sub">' + esc(sub) + (note ? ' · <b class="resume-note">' + esc(note) + '</b>' : '') + '</span>' +
      '<span class="chap-bar"><i style="width:' + a.pct + '%"></i></span>' +
      '<span class="chap-f"><span>正确率 <b>' + a.pct + '%</b></span><span>已做 ' + d + ' / ' + list.length + '</span></span>' +
      '</button>';
  }
  function hwCard(c) {
    var list = all.filter(function (q) { return q.ch === c.id; });
    var a = accOf(list);
    var d = doneOf(list);
    return '<button class="hwcard" data-act="start" data-ch="' + c.id + '">' +
      '<span class="hw-name">' + esc(c.name) + '</span>' +
      '<span class="hw-meta">' + list.length + ' 题 · 正确率 <b>' + a.pct + '%</b> · 已做 ' + d + '</span>' +
      '<span class="hw-bar"><i style="width:' + a.pct + '%"></i></span>' +
      '</button>';
  }
  function viewHome() {
    var cs = curSubject();
    var list = subjectQuestions();
    var total = list.length;
    var done = doneOf(list);
    var acc = accOf(list);
    var wrongCount = scopedWrongIds().length;
    var favCount = scopedFavIds().length;
    var customCount = list.filter(function (q) { return q.custom; }).length;
    var builtinCount = total - customCount;

    var tabs = SUBJECTS.map(function (s) {
      var n = subjectQuestions(s.id).length;
      return '<button class="subtab' + (s.id === activeSubject ? ' active' : '') + '" data-act="subject" data-subject="' + s.id + '">' +
        '<b>' + esc(s.name) + '</b><span>' + n + ' 题</span></button>';
    }).join('');

    var groups = cs.groups.map(function (g) {
      if (g.kind === 'hw') {
        return '<h2>' + esc(g.name) + '</h2><div class="grid2">' +
          g.chapters.map(hwCard).join('') + '</div>';
      }
      return '<h2>' + esc(g.name) + '</h2>' + g.chapters.map(chapCard).join('');
    }).join('');

    return '<section class="view">' +
      '<div class="subtabs">' + tabs + '</div>' +
      '<div class="hero">' +
        '<div class="hero-top">' +
          '<div>' +
            '<div class="hero-kicker">' + esc(cs.kicker) + '</div>' +
            '<div class="hero-num">' + acc.pct + '%<span> 总正确率</span></div>' +
            '<div class="muted">已练 ' + done + ' / ' + total + ' 题 · 答对 ' + acc.r + ' 次</div>' +
          '</div>' +
          '<div class="ring" style="--v:' + acc.pct + '"><span>' + acc.pct + '%</span></div>' +
        '</div>' +
        '<div class="hero-actions">' +
          '<button class="btn primary" data-act="random">随机练全部</button>' +
          '<button class="btn" data-act="wrongStart">错题重练' + (wrongCount ? '（' + wrongCount + '）' : '') + '</button>' +
        '</div>' +
      '</div>' +
      groups +
      '<div class="card list" style="margin-top:18px">' +
        '<button data-act="goto" data-view="wrong"><span class="ico">✕</span>错题本<span class="chev">' + wrongCount + ' 题 →</span></button>' +
        '<button data-act="goto" data-view="fav"><span class="ico">★</span>收藏夹<span class="chev">' + favCount + ' 题 →</span></button>' +
        '<button data-act="goto" data-view="import"><span class="ico">＋</span>导入题目<span class="chev">' + customCount + ' 题 →</span></button>' +
        '<button data-act="goto" data-view="settings"><span class="ico">⚙</span>设置<span class="chev">→</span></button>' +
      '</div>' +
      '<p class="foot">' + esc(cs.name) + '题库 ' + builtinCount + ' 题' +
        (customCount ? '，自建 ' + customCount + ' 题' : '') + '。记录保存在本机。</p>' +
      '</section>';
  }

  /* ---------- session ---------- */
  function orderFor(q) {
    var arr = q.o.map(function (_, i) { return i; });
    if (settings.shuffle && q.t !== 'j') shuffle(arr);
    return arr;
  }
  function start(ch) {
    var resumed = resumableSession(ch);
    if (resumed) {
      session = resumed;
      ui.stem = false;
      persistSession();
      go('quiz');
      toast('已恢复上次进度');
      return;
    }
    var list;
    if (ch === 'wrong') list = scopedWrongIds().map(function (id) { return MAP.get(id); }).filter(Boolean);
    else if (ch === 'fav') list = scopedFavIds().map(function (id) { return MAP.get(id); }).filter(Boolean);
    else if (ch === 'all') list = subjectQuestions().slice();
    else list = all.filter(function (q) { return q.ch === ch; });

    if (!list.length) { toast(ch === 'wrong' ? '错题本是空的' : ch === 'fav' ? '收藏夹是空的' : '没有题目'); return; }
    if (ch === 'all') list = shuffle(list);
    ui.stem = false;
    session = {
      ch: ch, subject: activeSubject, idx: 0, answers: {}, picks: {}, blanks: {}, start: Date.now(),
      list: list.map(function (q) { return { qid: q.id, order: orderFor(q) }; })
    };
    persistSession();
    go('quiz');
  }
  function cur() {
    if (!session) return null;
    var e = session.list[session.idx];
    if (!e) return null;
    var q = MAP.get(e.qid);
    return q ? { q: q, e: e } : null;
  }

  /* ---------- quiz ---------- */
  function viewQuiz() {
    var c = cur();
    if (!c) return '<section class="view"><div class="empty"><p>没有进行中的练习</p><span>回首页选一个章节开始吧</span></div></section>';
    var q = c.q, e = c.e;
    var ans = session.answers[q.id];
    var locked = !!ans;
    var picks = session.picks[q.id] || [];
    var sel = locked ? ans.sel : picks;
    var total = session.list.length;
    var pct = Math.round((session.idx + (locked ? 1 : 0)) * 100 / total);
    var isLast = session.idx === total - 1;
    var isFav = fav.indexOf(q.id) >= 0;
    var isBlank = q.t === 'b';

    var opts = isBlank ? '' : e.order.map(function (orig, i) {
      var cls = '';
      if (locked) {
        if (q.a.indexOf(orig) >= 0) cls = 'ok';
        else if (sel.indexOf(orig) >= 0) cls = 'bad';
        else cls = 'dim';
      } else if (sel.indexOf(orig) >= 0) cls = 'sel';
      var k = q.t === 'j' ? (i === 0 ? '√' : '×') : LETTER[i];
      var optWhy = locked && q.oa && q.oa[orig]
        ? '<span class="opt-a">' + esc(q.oa[orig]) + '</span>' : '';
      return '<button class="opt ' + cls + '" data-act="opt" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' +
        '<span class="k">' + k + '</span><span class="t">' + esc(q.o[orig]) + '</span>' + optWhy + '</button>';
    }).join('');

    var ansText = isBlank ? staticAns(q) : q.a.map(function (orig) {
      return q.t === 'j' ? q.o[orig] : LETTER[e.order.indexOf(orig)] + '. ' + q.o[orig];
    }).join('；');

    var blankHtml = '';
    if (isBlank) {
      var nbl = q.blanks || (q.ans || []).length || 1;
      var rows = [];
      var typed = (session.blanks && session.blanks[q.id]) || [];
      for (var bi = 0; bi < nbl; bi++) {
        if (!locked) {
          rows.push('<label class="blank-row"><span class="blank-no">第 ' + (bi + 1) + ' 空</span>' +
            '<input class="blank-input" data-i="' + bi + '" type="text" value="' + esc(typed[bi] || '') + '" placeholder="输入第 ' + (bi + 1) + ' 空答案" autocomplete="off" autocapitalize="off" spellcheck="false"></label>');
        } else {
          var uval = (ans.sel || [])[bi] || '';
          var good = blankMatch(uval, (q.ans || [])[bi]);
          rows.push('<div class="blank-row ' + (good ? 'ok' : 'bad') + '"><span class="blank-no">第 ' + (bi + 1) + ' 空</span>' +
            '<div class="blank-val"><code>' + esc(uval || '未作答') + '</code>' +
            (good ? '' : '<span class="blank-right">正确：<code>' + esc((q.ans || [])[bi]) + '</code></span>') + '</div></div>');
        }
      }
      blankHtml = '<div class="blank-panel' + (locked ? ' locked' : '') + '">' + rows.join('') + '</div>';
    }

    var foot;
    if (locked) {
      foot = '<div class="qfoot">' +
        '<button class="btn ghost" data-act="prev"' + (session.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn primary" data-act="next">' + (isLast ? '查看结果' : '下一题') + '</button></div>';
    } else if (q.t === 'm' || isBlank) {
      foot = '<div class="qfoot">' +
        '<button class="btn ghost" data-act="prev"' + (session.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn ghost" data-act="skip">跳过</button>' +
        '<button class="btn primary" data-act="submit"' + (q.t === 'm' && !picks.length ? ' disabled' : '') + '>提交答案</button></div>';
    } else {
      foot = '<div class="qfoot">' +
        '<button class="btn ghost" data-act="prev"' + (session.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn ghost" data-act="skip">跳过</button></div>';
    }

    var stemHelp = '';
    if (!locked && q.qe) {
      stemHelp = '<div class="stem-help">' +
        '<button class="stem-toggle" data-act="stem">' + (ui.stem ? '收起题意解读' : '看不懂题干？先看题意解读') + '</button>' +
        (ui.stem ? '<div class="stem-box"><span class="lbl">题目在问什么</span>' + esc(q.qe) + '</div>' : '') +
        '</div>';
    }

    var fb = locked
      ? '<div class="fb ' + (ans.ok ? 'ok' : 'bad') + '">' +
          '<div class="fb-title">' + (ans.ok ? '✓ 回答正确' : '✕ 回答错误') + '</div>' +
          (ans.ok ? '' : '<div class="fb-line">正确答案：<b>' + esc(ansText) + '</b></div>') +
          (q.qe ? '<div class="fb-qe"><span class="lbl">题目在问什么</span>' + esc(q.qe) + '</div>' : '') +
          (q.e ? '<div class="fb-exp"><span class="lbl">答案解析</span>' + esc(q.e) + '</div>' : '') +
          (q.src ? '<div class="fb-src">来源：' + esc(q.src) + '</div>' : '') +
          (q.kp ? '<div class="fb-kp">知识点：' + esc(q.kp) + '</div>' : '') +
        '</div>'
      : '<div class="hint">' + (isBlank ? '填空题：在每个输入框中填写答案后点“提交答案”' : q.t === 'm' ? '多选题：选出所有正确项后点“提交答案”' : '点击选项作答，即时看解析') + '</div>';

    return '<section class="view">' +
      '<div class="qhead">' +
        '<span class="tag">' + esc(chapterName(q.ch)) + '</span>' +
        '<span class="tag ghost">' + TYPE[q.t] + '</span>' +
        '<span class="qidx">' + (session.idx + 1) + ' / ' + total + '</span>' +
        '<button class="star' + (isFav ? ' on' : '') + '" data-act="fav" aria-label="收藏">★</button>' +
      '</div>' +
      '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
      '<div class="qtext">' + esc(q.q) + '</div>' +
      (isBlank ? templateBlock(q) : '') +
      stemHelp +
      (isBlank ? blankHtml : '<div class="opts">' + opts + '</div>') +
      fb + foot +
      '</section>';
  }

  function choose(i) {
    var c = cur();
    if (!c) return;
    var q = c.q, e = c.e;
    if (session.answers[q.id]) return;
    var orig = e.order[i];
    if (orig == null) return;
    if (q.t === 'm') {
      var arr = session.picks[q.id] || [];
      var k = arr.indexOf(orig);
      if (k >= 0) arr.splice(k, 1); else arr.push(orig);
      session.picks[q.id] = arr;
      persistSession();
      render(true);
    } else {
      grade([orig]);
    }
  }

  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort(), y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  function recordAnswer(q, ok, lastSel) {
    delete session.picks[q.id];
    var st = stats[q.id] || { r: 0, w: 0 };
    if (ok) st.r = (st.r || 0) + 1; else st.w = (st.w || 0) + 1;
    st.last = lastSel.slice();
    stats[q.id] = st;
    var wi = wrong.indexOf(q.id);
    if (!ok && wi < 0) wrong.push(q.id);
    if (ok && wi >= 0) wrong.splice(wi, 1);
    save('stats', stats);
    save('wrong', wrong);
    persistSession();
    render();

    if (ok && settings.autoNext) {
      var at = session.idx;
      setTimeout(function () {
        if (ui.view === 'quiz' && session && session.idx === at && session.answers[q.id]) nextQ();
      }, 850);
    }
  }
  function grade(sel) {
    var c = cur();
    if (!c) return;
    var q = c.q;
    if (session.answers[q.id]) return;
    var ok = sameSet(sel, q.a);
    session.answers[q.id] = { sel: sel.slice().sort(function (a, b) { return a - b; }), ok: ok };
    recordAnswer(q, ok, sel);
  }
  function gradeBlank(vals) {
    var c = cur();
    if (!c) return;
    var q = c.q;
    if (session.answers[q.id]) return;
    var ans = q.ans || [];
    var ok = vals.length === ans.length && vals.every(function (v, i) { return blankMatch(v, ans[i]); });
    session.answers[q.id] = { sel: vals.slice(), ok: ok };
    recordAnswer(q, ok, vals);
  }

  function nextQ() {
    if (!session) return;
    if (session.idx >= session.list.length - 1) { finish(); return; }
    session.idx++;
    ui.stem = false;
    persistSession();
    render();
    window.scrollTo(0, 0);
  }
  function prevQ() {
    if (!session || session.idx === 0) return;
    session.idx--;
    ui.stem = false;
    persistSession();
    render();
    window.scrollTo(0, 0);
  }
  function skipQ() {
    if (!session) return;
    if (session.idx >= session.list.length - 1) { finish(); return; }
    session.idx++;
    ui.stem = false;
    persistSession();
    render();
    window.scrollTo(0, 0);
  }

  function finish() {
    var items = session.list.map(function (e) {
      var q = MAP.get(e.qid);
      return q ? { q: q, a: session.answers[q.id] || null } : null;
    }).filter(Boolean);
    last = {
      items: items,
      ok: items.filter(function (x) { return x.a && x.a.ok; }).length,
      total: items.length,
      ms: Date.now() - session.start,
      ch: session.ch,
      subject: session.subject
    };
    removeSavedSession(session.ch, session.subject);
    session = null;
    go('result');
  }

  /* ---------- result ---------- */
  function viewResult() {
    if (!last) return '<section class="view"><div class="empty"><p>暂无结果</p></div></section>';
    var pct = last.total ? Math.round(last.ok * 100 / last.total) : 0;
    var bad = last.items.filter(function (x) { return x.a && !x.a.ok; });
    var skipped = last.items.filter(function (x) { return !x.a; });
    var tip = pct >= 90 ? '很稳，继续保持' : pct >= 70 ? '不错，把错题再过一遍' : pct >= 50 ? '基础还需巩固' : '别急，对着解析重新看一遍';

    var list = bad.map(function (x) {
      var q = x.q;
      var yours = chosenText(q, x.a.sel);
      return '<details class="rq"><summary>' + esc(q.q) + '</summary><div class="body">' +
        '<div>正确答案：<b>' + esc(staticAns(q)) + '</b></div>' +
        '<div>你的答案：' + esc(yours) + '</div>' +
        '<div style="margin-top:6px">' + detailHtml(q) + '</div></div></details>';
    }).join('');

    return '<section class="view result">' +
      '<div class="ring plain big" style="--v:' + pct + '"><span>' + pct + '%</span></div>' +
      '<h2>' + tip + '</h2>' +
      '<p class="muted">' + modeName(last.ch) + ' · 共 ' + last.total + ' 题</p>' +
      '<div class="stats3">' +
        '<div><b>' + last.ok + '</b><span>答对</span></div>' +
        '<div><b>' + bad.length + '</b><span>答错</span></div>' +
        '<div><b>' + fmtTime(last.ms) + '</b><span>用时</span></div>' +
      '</div>' +
      (list ? '<div class="review"><h2 style="margin:4px 2px 10px">错题回顾</h2>' + list + '</div>' : (last.ok === last.total && last.total ? '<p class="muted">全部答对，漂亮！</p>' : '<p class="muted">本轮没有答错的题</p>')) +
      (skipped.length ? '<p class="muted" style="margin-top:8px">跳过 ' + skipped.length + ' 题（不计入正确率）</p>' : '') +
      '<div class="row"><button class="btn primary" data-act="again">再练一轮</button>' +
      '<button class="btn" data-act="home">返回首页</button></div>' +
      '</section>';
  }

  /* ---------- wrong book ---------- */
  function viewWrong() {
    var items = scopedWrongIds().map(function (id) { return MAP.get(id); }).filter(Boolean);
    var cards = items.map(function (q) {
      var st = stats[q.id] || {};
      var yours = st.last ? chosenText(q, st.last) : '暂无';
      return '<article class="wq">' +
        '<div class="wq-top"><span class="tag">' + esc(chapterName(q.ch)) + '</span><span class="tag ghost">' + TYPE[q.t] + '</span>' +
        '<span class="muted" style="margin-left:auto;font-size:11px">错 ' + (st.w || 0) + ' 次 / 对 ' + (st.r || 0) + ' 次</span></div>' +
        '<div class="wq-q">' + esc(q.q) + '</div>' +
        '<div class="wq-a">正确答案：<b>' + esc(staticAns(q)) + '</b>　最近作答：' + esc(yours) + '</div>' +
        '<details class="wq-det"><summary>查看题意与逐项解析</summary><div class="wq-detail">' + detailHtml(q) + '</div></details>' +
        '<div class="ops"><button class="link" data-act="unwrong" data-id="' + q.id + '">移出错题本</button></div>' +
        '</article>';
    }).join('');

    if (!items.length) {
      return '<section class="view"><div class="empty"><p>' + esc(curSubject().name) + '错题本是空的</p><span>答错的题会自动收进来，答对后自动移出</span>' +
        '<button class="btn" style="margin-top:16px" data-act="home">去练习</button></div></section>';
    }
    return '<section class="view">' +
      '<div class="row" style="margin:12px 0 14px">' +
        '<button class="btn primary" style="flex:1" data-act="start" data-ch="wrong">重练这 ' + items.length + ' 题</button>' +
        '<button class="btn ghost" data-act="clearwrong">清空</button>' +
      '</div>' + cards + '</section>';
  }

  /* ---------- favorites ---------- */
  function viewFav() {
    var items = scopedFavIds().map(function (id) { return MAP.get(id); }).filter(Boolean);
    var cards = items.map(function (q) {
      return '<article class="wq">' +
        '<div class="wq-top"><span class="tag">' + esc(chapterName(q.ch)) + '</span><span class="tag ghost">' + TYPE[q.t] + '</span></div>' +
        '<div class="wq-q">' + esc(q.q) + '</div>' +
        '<div class="wq-a">正确答案：<b>' + esc(staticAns(q)) + '</b></div>' +
        '<details class="wq-det"><summary>查看题意与逐项解析</summary><div class="wq-detail">' + detailHtml(q) + '</div></details>' +
        '<div class="ops"><button class="link" data-act="unfav" data-id="' + q.id + '">取消收藏</button></div>' +
        '</article>';
    }).join('');

    if (!items.length) {
      return '<section class="view"><div class="empty"><p>' + esc(curSubject().name) + '收藏夹是空的</p><span>刷题时点右上角的 ★ 就能收藏</span>' +
        '<button class="btn" style="margin-top:16px" data-act="home">去练习</button></div></section>';
    }
    return '<section class="view">' +
      '<button class="btn primary block" style="margin:12px 0 14px" data-act="start" data-ch="fav">练这 ' + items.length + ' 题</button>' +
      cards + '</section>';
  }

  /* ---------- import ---------- */
  function viewImport() {
    var cs = curSubject();
    var chs = subjectChapters();
    var chLabels = chs.map(function (c) { return c.id + ' ' + c.name; }).join(' / ');
    var count = custom.filter(function (q) { return subjectOf(q) === activeSubject; }).length;
    return '<section class="view">' +
      '<div class="card" style="padding:14px;margin-top:12px">' +
        '<p style="font-size:13px;line-height:1.7">把题目按下面格式贴进来，会导入到当前科目「' + esc(cs.name) + '」：<br>' +
        '<code>ch</code> 章节（' + esc(chLabels) + '）　<code>t</code> 题型 s 单选 / m 多选 / j 判断 / b 填空<br>' +
        '<code>q</code> 题干　<code>o</code> 选项　<code>a</code> 正确答案下标（从 0 开始）　<code>e</code> 解析<br>' +
        '填空题用法：<code>{"ch":"db3","t":"b","q":"题干","blanks":2,"ans":["答案1","答案2"],"e":"解析"}</code></p>' +
      '</div>' +
      '<pre>[{"ch":"' + chs[0].id + '","t":"s","q":"示例题干（　）","o":["选项一","选项二","选项三","选项四"],"a":[0],"e":"示例解析。"}]</pre>' +
      '<textarea id="impBox" placeholder="在这里粘贴 JSON 数组…"></textarea>' +
      '<div class="row" style="margin-top:12px">' +
        '<button class="btn primary" style="flex:1" data-act="doImport">导入并合并</button>' +
        '<button class="btn" data-act="doExport">导出</button>' +
      '</div>' +
      '<p class="muted" style="margin-top:12px">' + esc(cs.name) + '已导入 ' + count + ' 题。数据保存在本机，建议导出备份。</p>' +
      (count ? '<button class="btn danger block" style="margin-top:12px" data-act="clearCustom">清空' + esc(cs.name) + '已导入的 ' + count + ' 题</button>' : '') +
      '</section>';
  }

  function parseImport(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { return { err: 'JSON 格式有误：' + e.message }; }
    if (!Array.isArray(data)) data = [data];
    if (!data.length) return { err: '没有读到题目' };
    var chs = subjectChapters().map(function (c) { return c.id; });
    var out = [];
    for (var i = 0; i < data.length; i++) {
      var d = data[i] || {};
      var n = i + 1;
      if (!d.q || typeof d.q !== 'string') return { err: '第 ' + n + ' 题缺少题干 q' };
      var ch0 = d.ch || chs[0];
      if (chs.indexOf(ch0) < 0) return { err: '第 ' + n + ' 题章节 ch 不属于当前科目（可用：' + chs.join(' / ') + '）' };
      if (d.t === 'b' || Array.isArray(d.ans)) {
        var ansArr = Array.isArray(d.ans) ? d.ans.map(String) : (Array.isArray(d.a) && d.a.every(function (x) { return typeof x === 'string'; }) ? d.a.map(String) : []);
        if (!ansArr.length) return { err: '第 ' + n + ' 题是填空题，缺少 ans 答案数组' };
        out.push({
          id: 'custom-' + Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 6),
          ch: ch0, t: 'b', q: d.q, tpl: d.tpl || '', blanks: d.blanks || ansArr.length,
          ans: ansArr, o: [], a: [], e: d.e || '', kp: d.kp || '自建题目', custom: true
        });
        continue;
      }
      if (!Array.isArray(d.o) || d.o.length < 2) return { err: '第 ' + n + ' 题选项 o 至少 2 项' };
      if (!Array.isArray(d.a) || !d.a.length) return { err: '第 ' + n + ' 题缺少答案 a' };
      if (d.a.some(function (x) { return !Number.isInteger(x) || x < 0 || x >= d.o.length; })) return { err: '第 ' + n + ' 题答案下标越界' };
      var t = ['s', 'm', 'j'].indexOf(d.t) >= 0 ? d.t : (d.a.length > 1 ? 'm' : 's');
      if (t === 's' && d.a.length !== 1) return { err: '第 ' + n + ' 题是单选，答案应只有 1 个' };
      if (t === 'j' && d.o.length !== 2) return { err: '第 ' + n + ' 题是判断题，选项应只有两个' };
      out.push({
        id: 'custom-' + Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 6),
        ch: ch0, t: t, q: d.q, o: d.o.map(String), a: d.a.slice().sort(function (x, y) { return x - y; }),
        e: d.e || '', kp: d.kp || '自建题目', custom: true
      });
    }
    return { list: out };
  }

  /* ---------- settings ---------- */
  function viewSettings() {
    var cs = curSubject();
    var list = subjectQuestions();
    var total = list.length;
    var done = doneOf(list);
    var acc = accOf(list);
    function toggle(k, title, sub) {
      return '<div class="setrow">' +
        '<div class="lab"><b>' + title + '</b><span>' + sub + '</span></div>' +
        '<button class="switch' + (settings[k] ? ' on' : '') + '" data-act="toggle" data-key="' + k + '" aria-label="' + title + '"></button>' +
        '</div>';
    }
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return '<section class="view">' +
      '<div class="grid2" style="margin-top:12px">' +
        '<div class="tile"><span class="t">' + done + ' / ' + total + '</span><span class="d">' + esc(cs.name) + '已练题目</span></div>' +
        '<div class="tile"><span class="t">' + acc.pct + '%</span><span class="d">' + esc(cs.name) + '累计正确率</span></div>' +
      '</div>' +
      '<div class="card list" style="margin-top:14px">' +
        toggle('autoNext', '答对自动下一题', '答错时停留在解析页') +
        toggle('shuffle', '打乱选项顺序', '判断题固定顺序') +
        '<div class="setrow">' +
          '<div class="lab"><b>深色模式</b><span>跟随系统或手动切换</span></div>' +
          '<button class="switch' + (dark ? ' on' : '') + '" data-act="toggleTheme" aria-label="深色模式"></button>' +
        '</div>' +
      '</div>' +
      '<p class="muted" style="margin:16px 2px">答题记录、错题本、收藏都保存在本机，不会上传。清除浏览器数据会丢失。</p>' +
      '<button class="btn danger block" data-act="reset">清除全部科目的答题记录</button>' +
      '</section>';
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (act === 'subject') {
      var sid = el.getAttribute('data-subject');
      if (SUBJ_MAP[sid] && sid !== activeSubject) {
        activeSubject = sid;
        save('subject', activeSubject);
        applySubjectChrome();
        go('home');
      }
      return;
    }
    if (act === 'start') { start(el.getAttribute('data-ch')); return; }
    if (act === 'random') { start('all'); return; }
    if (act === 'wrongStart') { start('wrong'); return; }
    if (act === 'goto') { go(el.getAttribute('data-view')); return; }
    if (act === 'home') { go('home'); return; }
    if (act === 'back') { go('home'); return; }
    if (act === 'stem') { ui.stem = !ui.stem; render(true); return; }
    if (act === 'opt') { choose(parseInt(el.getAttribute('data-i'), 10)); return; }
    if (act === 'submit') {
      var c = cur();
      if (!c) return;
      if (c.q.t === 'b') {
        var inputs = $$('#main .blank-input');
        var vals = inputs.map(function (inp) { return inp.value.trim(); });
        if (!vals.length || vals.some(function (v) { return !v; })) { toast('请填完所有空'); return; }
        gradeBlank(vals);
        return;
      }
      var picks = session.picks[c.q.id] || [];
      if (!picks.length) { toast('先选择答案'); return; }
      grade(picks);
      return;
    }
    if (act === 'next') { nextQ(); return; }
    if (act === 'prev') { prevQ(); return; }
    if (act === 'skip') { skipQ(); return; }
    if (act === 'again') {
      if (last) {
        if (last.subject && SUBJ_MAP[last.subject]) {
          activeSubject = last.subject;
          save('subject', activeSubject);
        }
        start(last.ch);
      } else go('home');
      return;
    }
    if (act === 'fav') {
      var c2 = cur();
      if (!c2) return;
      var id = c2.q.id;
      var i = fav.indexOf(id);
      if (i >= 0) { fav.splice(i, 1); toast('已取消收藏'); }
      else { fav.push(id); toast('已收藏'); }
      save('fav', fav);
      render(true);
      return;
    }
    if (act === 'unfav') {
      var fid = el.getAttribute('data-id');
      var fi = fav.indexOf(fid);
      if (fi >= 0) fav.splice(fi, 1);
      save('fav', fav);
      render();
      toast('已取消收藏');
      return;
    }
    if (act === 'unwrong') {
      var wid = el.getAttribute('data-id');
      var wi = wrong.indexOf(wid);
      if (wi >= 0) wrong.splice(wi, 1);
      save('wrong', wrong);
      render();
      toast('已移出错题本');
      return;
    }
    if (act === 'clearwrong') {
      var wids = scopedWrongIds();
      if (!wids.length) return;
      if (!confirm('清空「' + curSubject().name + '」错题本？')) return;
      wrong = wrong.filter(function (id) { return wids.indexOf(id) < 0; });
      save('wrong', wrong);
      removeSavedSession('wrong');
      render();
      toast('错题本已清空');
      return;
    }
    if (act === 'doImport') {
      var box = $('#impBox');
      if (!box || !box.value.trim()) { toast('先粘贴题目内容'); return; }
      var r = parseImport(box.value.trim());
      if (r.err) { toast(r.err); return; }
      custom = custom.concat(r.list);
      save('custom', custom);
      refresh();
      go('import');
      toast('已导入 ' + r.list.length + ' 题');
      return;
    }
    if (act === 'doExport') {
      var b2 = $('#impBox');
      if (!b2) return;
      var mine = custom.filter(function (q) { return subjectOf(q) === activeSubject; });
      if (!mine.length) { toast('当前科目还没有导入过题目'); return; }
      b2.value = JSON.stringify(mine.map(function (q) {
        if (q.t === 'b') return { ch: q.ch, t: 'b', q: q.q, tpl: q.tpl || '', blanks: q.blanks, ans: q.ans, e: q.e, kp: q.kp };
        return { ch: q.ch, t: q.t, q: q.q, o: q.o, a: q.a, e: q.e, kp: q.kp };
      }), null, 1);
      b2.focus();
      b2.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (err) {}
      toast(copied ? '已复制到剪贴板' : '已生成到文本框，可手动复制');
      return;
    }
    if (act === 'clearCustom') {
      var mineCount = custom.filter(function (q) { return subjectOf(q) === activeSubject; }).length;
      if (!mineCount) return;
      if (!confirm('删除「' + curSubject().name + '」全部导入的 ' + mineCount + ' 题？')) return;
      custom = custom.filter(function (q) { return subjectOf(q) !== activeSubject; });
      save('custom', custom);
      refresh();
      go('import');
      toast('已清空导入的题目');
      return;
    }
    if (act === 'toggle') {
      var key = el.getAttribute('data-key');
      settings[key] = !settings[key];
      save('settings', settings);
      render(true);
      return;
    }
    if (act === 'toggleTheme') {
      settings.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      save('settings', settings);
      applyTheme();
      render(true);
      return;
    }
    if (act === 'reset') {
      if (!confirm('清除全部科目的答题记录、错题本和收藏？导入的题目会保留。')) return;
      stats = {}; wrong = []; fav = []; session = null; last = null; savedSessions = {};
      save('stats', stats); save('wrong', wrong); save('fav', fav); save('sessions', savedSessions);
      go('home');
      toast('已清除记录');
      return;
    }
  });

  document.addEventListener('input', function (ev) {
    if (ui.view !== 'quiz') return;
    var t = ev.target;
    if (!t || !t.classList || !t.classList.contains('blank-input')) return;
    var c = cur();
    if (!c || c.q.t !== 'b') return;
    var inputs = $$('#main .blank-input');
    session.blanks[c.q.id] = inputs.map(function (inp) { return inp.value; });
    persistSession();
  });

  document.addEventListener('keydown', function (ev) {
    if (ui.view !== 'quiz') return;
    if (/^[1-7]$/.test(ev.key)) {
      var i = parseInt(ev.key, 10) - 1;
      var btn = main.querySelector('.opt[data-i="' + i + '"]');
      if (btn && !btn.disabled) { ev.preventDefault(); choose(i); }
    } else if (ev.key === 'Enter') {
      var c = cur();
      if (!c) return;
      if (session.answers[c.q.id]) nextQ();
      else if (c.q.t === 'm' && (session.picks[c.q.id] || []).length) grade(session.picks[c.q.id]);
      else if (c.q.t === 'b') {
        var inputs = $$('#main .blank-input');
        var vals = inputs.map(function (inp) { return inp.value.trim(); });
        if (vals.length && !vals.some(function (v) { return !v; })) gradeBlank(vals);
      }
    }
  });

  window.addEventListener('scroll', function () {
    bar.classList.toggle('scrolled', window.scrollY > 4);
  }, { passive: true });

  if (!all.length) {
    main.innerHTML = '<section class="view"><div class="empty"><p>题库加载失败</p><span>请确认 data 目录下的题库文件完整</span></div></section>';
  } else {
    go('home');
  }
})();

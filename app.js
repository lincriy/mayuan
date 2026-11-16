(function () {
  'use strict';

  var CH = [
    { id: 'dl', name: '导论', sub: '马克思主义是关于无产阶级和人类解放的科学' },
    { id: 'c1', name: '第一章', sub: '世界的物质性及发展规律' },
    { id: 'c2', name: '第二章', sub: '实践与认识及其发展规律' },
    { id: 'c3', name: '第三章', sub: '人类社会及其发展规律' }
  ];
  var HW = [
    { id: 'hw_dl', name: '导论-2' },
    { id: 'hw_c1', name: '第一章-2' },
    { id: 'hw_c2', name: '第二章-2' },
    { id: 'hw_c3', name: '第三章-2' }
  ];
  var ALLCH = CH.concat(HW);
  var TYPE = { s: '单选题', m: '多选题', j: '判断题' };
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
  var settings = Object.assign({ autoNext: false, shuffle: true, theme: '' }, load('settings', {}));
  save('settings', settings);

  var all = [];
  var MAP = new Map();
  function refresh() {
    all = (window.QB || []).concat(window.QB_ZUOYE || []).concat(custom);
    MAP = new Map(all.map(function (q) { return [q.id, q]; }));
    wrong = wrong.filter(function (id) { return MAP.has(id); });
    fav = fav.filter(function (id) { return MAP.has(id); });
  }
  refresh();

  var main = $('#main');
  var bar = $('#bar');
  var backBtn = $('#backBtn');
  var ui = { view: 'home' };
  var session = null;
  var last = null;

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
  applyTheme();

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
  function chapterName(id) {
    for (var i = 0; i < ALLCH.length; i++) if (ALLCH[i].id === id) return ALLCH[i].name;
    return '全部';
  }

  /* ---------- navigation ---------- */
  var TITLES = {
    home: ['马原刷题', '导论 · 第一至三章'],
    quiz: ['练习', ''],
    result: ['本轮结果', '看看错在哪'],
    wrong: ['错题本', '答对后自动移出'],
    fav: ['收藏夹', '标记过的重点题'],
    import: ['导入题目', '粘贴自己的题库'],
    settings: ['设置', '偏好与记录']
  };
  function go(view) {
    ui.view = view;
    var t = TITLES[view] || TITLES.home;
    $('#barTitle').textContent = t[0];
    var sub = t[1];
    if (view === 'quiz' && session) sub = modeName(session.ch);
    $('#barSub').textContent = sub;
    backBtn.hidden = view === 'home';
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
  function viewHome() {
    var total = all.length;
    var done = doneOf(all);
    var acc = accOf(all);
    var wrongCount = wrong.length;
    var favCount = fav.length;
    var customCount = custom.length;

    var hwCards = HW.map(function (c) {
      var list = all.filter(function (q) { return q.ch === c.id; });
      var a = accOf(list);
      var d = doneOf(list);
      return '<button class="hwcard" data-act="start" data-ch="' + c.id + '">' +
        '<span class="hw-name">' + c.name + '</span>' +
        '<span class="hw-meta">' + list.length + ' 题 · 正确率 <b>' + a.pct + '%</b> · 已做 ' + d + '</span>' +
        '<span class="hw-bar"><i style="width:' + a.pct + '%"></i></span>' +
        '</button>';
    }).join('');

    var chapters = CH.map(function (c) {
      var list = all.filter(function (q) { return q.ch === c.id; });
      var a = accOf(list);
      var d = doneOf(list);
      return '<button class="chap" data-act="start" data-ch="' + c.id + '">' +
        '<span class="chap-h"><span class="chap-name">' + c.name + '</span>' +
        '<span class="chap-n">' + list.length + ' 题</span></span>' +
        '<span class="chap-sub">' + c.sub + '</span>' +
        '<span class="chap-bar"><i style="width:' + a.pct + '%"></i></span>' +
        '<span class="chap-f"><span>正确率 <b>' + a.pct + '%</b></span><span>已做 ' + d + ' / ' + list.length + '</span></span>' +
        '</button>';
    }).join('');

    return '<section class="view">' +
      '<div class="hero">' +
        '<div class="hero-top">' +
          '<div>' +
            '<div class="hero-kicker">马克思主义基本原理</div>' +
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
      '<h2>作业原题</h2>' +
      '<div class="grid2">' + hwCards + '</div>' +
      '<h2>按章节练习</h2>' +
      chapters +
      '<div class="card list" style="margin-top:8px">' +
        '<button data-act="goto" data-view="wrong"><span class="ico">✕</span>错题本<span class="chev">' + wrongCount + ' 题 →</span></button>' +
        '<button data-act="goto" data-view="fav"><span class="ico">★</span>收藏夹<span class="chev">' + favCount + ' 题 →</span></button>' +
        '<button data-act="goto" data-view="import"><span class="ico">＋</span>导入题目<span class="chev">' + customCount + ' 题 →</span></button>' +
        '<button data-act="goto" data-view="settings"><span class="ico">⚙</span>设置<span class="chev">→</span></button>' +
      '</div>' +
      '<p class="foot">教材题库 ' + (total - (window.QB_ZUOYE || []).length - custom.length) + ' 题，作业原题 ' + (window.QB_ZUOYE || []).length + ' 题。记录保存在本机。</p>' +
      '</section>';
  }

  /* ---------- session ---------- */
  function orderFor(q) {
    var arr = q.o.map(function (_, i) { return i; });
    if (settings.shuffle && q.t !== 'j') shuffle(arr);
    return arr;
  }
  function start(ch) {
    var list;
    if (ch === 'wrong') list = wrong.map(function (id) { return MAP.get(id); }).filter(Boolean);
    else if (ch === 'fav') list = fav.map(function (id) { return MAP.get(id); }).filter(Boolean);
    else if (ch === 'all') list = all.slice();
    else list = all.filter(function (q) { return q.ch === ch; });

    if (!list.length) { toast(ch === 'wrong' ? '错题本是空的' : ch === 'fav' ? '收藏夹是空的' : '没有题目'); return; }
    if (ch === 'all') list = shuffle(list);
    session = {
      ch: ch, idx: 0, answers: {}, picks: {}, start: Date.now(),
      list: list.map(function (q) { return { qid: q.id, order: orderFor(q) }; })
    };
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

    var opts = e.order.map(function (orig, i) {
      var cls = '';
      if (locked) {
        if (q.a.indexOf(orig) >= 0) cls = 'ok';
        else if (sel.indexOf(orig) >= 0) cls = 'bad';
        else cls = 'dim';
      } else if (sel.indexOf(orig) >= 0) cls = 'sel';
      var k = q.t === 'j' ? (i === 0 ? '√' : '×') : LETTER[i];
      return '<button class="opt ' + cls + '" data-act="opt" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' +
        '<span class="k">' + k + '</span><span class="t">' + esc(q.o[orig]) + '</span></button>';
    }).join('');

    var ansText = q.a.map(function (orig) {
      return q.t === 'j' ? q.o[orig] : LETTER[e.order.indexOf(orig)] + '. ' + q.o[orig];
    }).join('；');

    var foot;
    if (locked) {
      foot = '<div class="qfoot">' +
        '<button class="btn ghost" data-act="prev"' + (session.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn primary" data-act="next">' + (isLast ? '查看结果' : '下一题') + '</button></div>';
    } else if (q.t === 'm') {
      foot = '<div class="qfoot">' +
        '<button class="btn ghost" data-act="prev"' + (session.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn ghost" data-act="skip">跳过</button>' +
        '<button class="btn primary" data-act="submit"' + (picks.length ? '' : ' disabled') + '>提交答案</button></div>';
    } else {
      foot = '<div class="qfoot">' +
        '<button class="btn ghost" data-act="prev"' + (session.idx === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn ghost" data-act="skip">跳过</button></div>';
    }

    var fb = locked
      ? '<div class="fb ' + (ans.ok ? 'ok' : 'bad') + '">' +
          '<div class="fb-title">' + (ans.ok ? '✓ 回答正确' : '✕ 回答错误') + '</div>' +
          (ans.ok ? '' : '<div class="fb-line">正确答案：<b>' + esc(ansText) + '</b></div>') +
          '<div class="fb-exp">' + esc(q.e || '') + '</div>' +
          (q.kp ? '<div class="fb-kp">知识点：' + esc(q.kp) + '</div>' : '') +
        '</div>'
      : '<div class="hint">' + (q.t === 'm' ? '多选题：选出所有正确项后点“提交答案”' : '点击选项作答，即时看解析') + '</div>';

    return '<section class="view">' +
      '<div class="qhead">' +
        '<span class="tag">' + chapterName(q.ch) + '</span>' +
        '<span class="tag ghost">' + TYPE[q.t] + '</span>' +
        '<span class="qidx">' + (session.idx + 1) + ' / ' + total + '</span>' +
        '<button class="star' + (isFav ? ' on' : '') + '" data-act="fav" aria-label="收藏">★</button>' +
      '</div>' +
      '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
      '<div class="qtext">' + esc(q.q) + '</div>' +
      '<div class="opts">' + opts + '</div>' +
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

  function grade(sel) {
    var c = cur();
    if (!c) return;
    var q = c.q;
    if (session.answers[q.id]) return;
    var ok = sameSet(sel, q.a);
    session.answers[q.id] = { sel: sel.slice().sort(function (a, b) { return a - b; }), ok: ok };
    delete session.picks[q.id];

    var st = stats[q.id] || { r: 0, w: 0 };
    if (ok) st.r = (st.r || 0) + 1; else st.w = (st.w || 0) + 1;
    st.last = sel.slice();
    stats[q.id] = st;
    var wi = wrong.indexOf(q.id);
    if (!ok && wi < 0) wrong.push(q.id);
    if (ok && wi >= 0) wrong.splice(wi, 1);
    save('stats', stats);
    save('wrong', wrong);
    render();

    if (ok && settings.autoNext) {
      var at = session.idx;
      setTimeout(function () {
        if (ui.view === 'quiz' && session && session.idx === at && session.answers[q.id]) nextQ();
      }, 850);
    }
  }

  function nextQ() {
    if (!session) return;
    if (session.idx >= session.list.length - 1) { finish(); return; }
    session.idx++;
    render();
    window.scrollTo(0, 0);
  }
  function prevQ() {
    if (!session || session.idx === 0) return;
    session.idx--;
    render();
    window.scrollTo(0, 0);
  }
  function skipQ() {
    if (!session) return;
    if (session.idx >= session.list.length - 1) { finish(); return; }
    session.idx++;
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
      ch: session.ch
    };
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
      var yours = (x.a.sel || []).map(function (i) { return q.o[i]; }).join('；') || '未作答';
      return '<details class="rq"><summary>' + esc(q.q) + '</summary><div class="body">' +
        '<div>正确答案：<b>' + esc(q.a.map(function (i) { return q.o[i]; }).join('；')) + '</b></div>' +
        '<div>你的答案：' + esc(yours) + '</div>' +
        '<div style="margin-top:6px">' + esc(q.e || '') + '</div></div></details>';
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
    var items = wrong.map(function (id) { return MAP.get(id); }).filter(Boolean);
    var cards = items.map(function (q) {
      var st = stats[q.id] || {};
      var yours = st.last ? st.last.map(function (i) { return q.o[i]; }).join('；') : '暂无';
      return '<article class="wq">' +
        '<div class="wq-top"><span class="tag">' + chapterName(q.ch) + '</span><span class="tag ghost">' + TYPE[q.t] + '</span>' +
        '<span class="muted" style="margin-left:auto;font-size:11px">错 ' + (st.w || 0) + ' 次 / 对 ' + (st.r || 0) + ' 次</span></div>' +
        '<div class="wq-q">' + esc(q.q) + '</div>' +
        '<div class="wq-a">正确答案：<b>' + esc(q.a.map(function (i) { return q.o[i]; }).join('；')) + '</b>　最近作答：' + esc(yours) + '</div>' +
        '<details><summary>查看解析</summary><p>' + esc(q.e || '') + (q.kp ? '<br>知识点：' + esc(q.kp) : '') + '</p></details>' +
        '<div class="ops"><button class="link" data-act="unwrong" data-id="' + q.id + '">移出错题本</button></div>' +
        '</article>';
    }).join('');

    if (!items.length) {
      return '<section class="view"><div class="empty"><p>错题本是空的</p><span>答错的题会自动收进来，答对后自动移出</span>' +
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
    var items = fav.map(function (id) { return MAP.get(id); }).filter(Boolean);
    var cards = items.map(function (q) {
      return '<article class="wq">' +
        '<div class="wq-top"><span class="tag">' + chapterName(q.ch) + '</span><span class="tag ghost">' + TYPE[q.t] + '</span></div>' +
        '<div class="wq-q">' + esc(q.q) + '</div>' +
        '<div class="wq-a">正确答案：<b>' + esc(q.a.map(function (i) { return q.o[i]; }).join('；')) + '</b></div>' +
        '<details><summary>查看解析</summary><p>' + esc(q.e || '') + (q.kp ? '<br>知识点：' + esc(q.kp) : '') + '</p></details>' +
        '<div class="ops"><button class="link" data-act="unfav" data-id="' + q.id + '">取消收藏</button></div>' +
        '</article>';
    }).join('');

    if (!items.length) {
      return '<section class="view"><div class="empty"><p>收藏夹是空的</p><span>刷题时点右上角的 ★ 就能收藏</span>' +
        '<button class="btn" style="margin-top:16px" data-act="home">去练习</button></div></section>';
    }
    return '<section class="view">' +
      '<button class="btn primary block" style="margin:12px 0 14px" data-act="start" data-ch="fav">练这 ' + items.length + ' 题</button>' +
      cards + '</section>';
  }

  /* ---------- import ---------- */
  function viewImport() {
    return '<section class="view">' +
      '<div class="card" style="padding:14px;margin-top:12px">' +
        '<p style="font-size:13px;line-height:1.7">把作业题按下面格式贴进来，就能混进题库一起刷：<br>' +
        '<code>ch</code> 章节 dl / c1 / c2 / c3　<code>t</code> 题型 s 单选 / m 多选 / j 判断<br>' +
        '<code>q</code> 题干　<code>o</code> 选项　<code>a</code> 正确答案下标（从 0 开始）　<code>e</code> 解析</p>' +
      '</div>' +
      '<pre>[{"ch":"c1","t":"s","q":"世界的本原是（　）","o":["物质","意识","精神","感觉"],"a":[0],"e":"世界统一于物质。"}]</pre>' +
      '<textarea id="impBox" placeholder="在这里粘贴 JSON 数组…"></textarea>' +
      '<div class="row" style="margin-top:12px">' +
        '<button class="btn primary" style="flex:1" data-act="doImport">导入并合并</button>' +
        '<button class="btn" data-act="doExport">导出</button>' +
      '</div>' +
      '<p class="muted" style="margin-top:12px">已导入 ' + custom.length + ' 题。数据保存在本机，建议导出备份。</p>' +
      (custom.length ? '<button class="btn danger block" style="margin-top:12px" data-act="clearCustom">清空已导入的 ' + custom.length + ' 题</button>' : '') +
      '</section>';
  }

  function parseImport(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { return { err: 'JSON 格式有误：' + e.message }; }
    if (!Array.isArray(data)) data = [data];
    if (!data.length) return { err: '没有读到题目' };
    var out = [];
    for (var i = 0; i < data.length; i++) {
      var d = data[i] || {};
      var n = i + 1;
      if (!d.q || typeof d.q !== 'string') return { err: '第 ' + n + ' 题缺少题干 q' };
      if (!Array.isArray(d.o) || d.o.length < 2) return { err: '第 ' + n + ' 题选项 o 至少 2 项' };
      if (!Array.isArray(d.a) || !d.a.length) return { err: '第 ' + n + ' 题缺少答案 a' };
      if (d.a.some(function (x) { return !Number.isInteger(x) || x < 0 || x >= d.o.length; })) return { err: '第 ' + n + ' 题答案下标越界' };
      var t = ['s', 'm', 'j'].indexOf(d.t) >= 0 ? d.t : (d.a.length > 1 ? 'm' : 's');
      if (t === 's' && d.a.length !== 1) return { err: '第 ' + n + ' 题是单选，答案应只有 1 个' };
      if (t === 'j' && d.o.length !== 2) return { err: '第 ' + n + ' 题是判断题，选项应只有“正确/错误”两个' };
      out.push({
        id: 'custom-' + Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 6),
        ch: ['dl', 'c1', 'c2', 'c3'].indexOf(d.ch) >= 0 ? d.ch : 'dl',
        t: t, q: d.q, o: d.o.map(String), a: d.a.slice().sort(function (x, y) { return x - y; }),
        e: d.e || '', kp: d.kp || '自建题目', custom: true
      });
    }
    return { list: out };
  }

  /* ---------- settings ---------- */
  function viewSettings() {
    var total = all.length;
    var done = doneOf(all);
    var acc = accOf(all);
    function toggle(k, title, sub) {
      return '<div class="setrow">' +
        '<div class="lab"><b>' + title + '</b><span>' + sub + '</span></div>' +
        '<button class="switch' + (settings[k] ? ' on' : '') + '" data-act="toggle" data-key="' + k + '" aria-label="' + title + '"></button>' +
        '</div>';
    }
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return '<section class="view">' +
      '<div class="grid2" style="margin-top:12px">' +
        '<div class="tile"><span class="t">' + done + ' / ' + total + '</span><span class="d">已练题目</span></div>' +
        '<div class="tile"><span class="t">' + acc.pct + '%</span><span class="d">累计正确率</span></div>' +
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
      '<button class="btn danger block" data-act="reset">清除全部答题记录</button>' +
      '</section>';
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (act === 'start') { start(el.getAttribute('data-ch')); return; }
    if (act === 'random') { start('all'); return; }
    if (act === 'wrongStart') { start('wrong'); return; }
    if (act === 'goto') { go(el.getAttribute('data-view')); return; }
    if (act === 'home') { go('home'); return; }
    if (act === 'back') { go('home'); return; }
    if (act === 'opt') { choose(parseInt(el.getAttribute('data-i'), 10)); return; }
    if (act === 'submit') {
      var c = cur();
      var picks = c ? (session.picks[c.q.id] || []) : [];
      if (!picks.length) { toast('先选择答案'); return; }
      grade(picks);
      return;
    }
    if (act === 'next') { nextQ(); return; }
    if (act === 'prev') { prevQ(); return; }
    if (act === 'skip') { skipQ(); return; }
    if (act === 'again') { if (last) start(last.ch); else go('home'); return; }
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
      if (!wrong.length) return;
      if (!confirm('清空错题本？')) return;
      wrong = [];
      save('wrong', wrong);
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
      if (!custom.length) { toast('还没有导入过题目'); return; }
      b2.value = JSON.stringify(custom.map(function (q) {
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
      if (!confirm('删除全部导入的题目？')) return;
      custom = [];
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
      if (!confirm('清除全部答题记录、错题本和收藏？导入的题目会保留。')) return;
      stats = {}; wrong = []; fav = []; session = null; last = null;
      save('stats', stats); save('wrong', wrong); save('fav', fav);
      go('home');
      toast('已清除记录');
      return;
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ui.view !== 'quiz') return;
    if (ev.key >= '1' && ev.key <= '4') {
      var i = parseInt(ev.key, 10) - 1;
      var btn = main.querySelector('.opt[data-i="' + i + '"]');
      if (btn && !btn.disabled) { ev.preventDefault(); choose(i); }
    } else if (ev.key === 'Enter') {
      var c = cur();
      if (!c) return;
      if (session.answers[c.q.id]) nextQ();
      else if (c.q.t === 'm' && (session.picks[c.q.id] || []).length) grade(session.picks[c.q.id]);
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

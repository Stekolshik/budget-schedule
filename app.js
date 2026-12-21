(function () {
'use strict';

/* ═══════════════ утилиты ═══════════════ */

var $ = function (sel, root) { return (root || document).querySelector(sel); };
var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function fmtNum(n) {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}
function fmt(n) {
  return fmtNum(n) + ' Br';
}

function parseNum(v) {
  var n = parseFloat(v);
  return isFinite(n) && n > 0 ? n : 0;
}

/* число из денежного поля: пусто → 0; непарсимый текст (badInput) → NaN, чтобы не затереть state */
function readMoney(inp) {
  if (inp.validity && inp.validity.badInput) return NaN;
  return parseNum(String(inp.value).replace(',', '.'));
}

function shake(node) {
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
}

/* цвет: hex ↔ hsl, сдвиг оттенка, glow */
function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function hexToGlow(hex) {
  var c = hexToRgb(hex);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',.25)';
}
function hexToHsl(hex) {
  var c = hexToRgb(hex).map(function (x) { return x / 255; });
  var max = Math.max(c[0], c[1], c[2]), min = Math.min(c[0], c[1], c[2]);
  var h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    var d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === c[0]) h = ((c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0));
    else if (max === c[1]) h = (c[2] - c[0]) / d + 2;
    else h = (c[0] - c[1]) / d + 4;
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}
function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.min(100, Math.max(0, s)); l = Math.min(100, Math.max(0, l));
  s /= 100; l /= 100;
  var c = (1 - Math.abs(2 * l - 1)) * s;
  var x = c * (1 - Math.abs((h / 60) % 2 - 1));
  var m = l - c / 2;
  var rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return '#' + rgb.map(function (v) {
    var n = Math.round((v + m) * 255);
    return (n < 16 ? '0' : '') + n.toString(16);
  }).join('');
}
function shiftHue(hex, deg) {
  var c = hexToHsl(hex);
  return hslToHex(c[0] + deg, c[1], c[2]);
}
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  var h = 0;
  if (d) {
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, max ? d / max : 0, max];
}
function hsvToHex(h, s, v) {
  h = ((h % 360) + 360) % 360; s = Math.min(1, Math.max(0, s)); v = Math.min(1, Math.max(0, v));
  var c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  var rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return '#' + rgb.map(function (ch) {
    var n = Math.round((ch + m) * 255);
    return (n < 16 ? '0' : '') + n.toString(16);
  }).join('');
}
function isHexColor(v) {
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
}

var CAT_PALETTE = ['#ff2e88', '#00e5ff', '#b26bff', '#ffb020', '#39ff8e', '#5c8aff', '#ff5c5c', '#ff7a1a'];
var catPalIdx = 3;
function nextCatColor() { return CAT_PALETTE[catPalIdx++ % CAT_PALETTE.length]; }

/* ═══════════════ состояние ═══════════════ */

var seq = 0;
function uid() { return ++seq; }

function mkSub(name, color) {
  return { id: uid(), name: name, color: color };
}
function mkCat(name, color, subs) {
  var c = { id: uid(), name: name, color: color, limit: 0, subitems: [] };
  subs.forEach(function (s, i) {
    c.subitems.push(mkSub(s, shiftHue(color, (i + 1) * 36)));
  });
  return c;
}

function defaultState() {
  seq = 0;
  return {
    profileName: 'Мой профиль',
    income: 0,
    budget: 0,
    cycleKey: null,
    months: [],
    colors: { green: '#28273a', red: '#ff2244' },
    ui: { pink: '#ff2e88', cyan: '#00e5ff', violet: '#b26bff', text: '#e8ecff', muted: '#7d86ad' },
    bg: null,
    categories: [
      mkCat('Еда', '#ff2e88', ['кофе', 'мясо', 'напитки']),
      mkCat('Ежемесячные', '#00e5ff', ['аренда', 'интернет']),
      mkCat('Развлечения', '#b26bff', ['кино', 'игры'])
    ],
    expenses: []
  };
}

var state = defaultState();
var openSubs = {};   // id подпункта → раскрыт ли список трат
var openMonths = {}; // cycleKey месяца → раскрыт ли в сводке
var pendingImport = null;

/* ключ цикла 'YYYY-M' */
function cycleKeyFor(date) {
  return date.getFullYear() + '-' + (date.getMonth() + 1);
}

/* порядковый номер месяца ключа и обратно — сравнение '2026-9' < '2026-10' */
function keyNum(key) {
  var p = key.split('-');
  return (+p[0]) * 12 + (+p[1] - 1);
}
function numToKey(n) {
  return Math.floor(n / 12) + '-' + (n % 12 + 1);
}

/*
 * Переключение активного месяца (вручную, из Сводки): уходящий месяц
 * фиксирует снапшот бюджет/доход, у открываемого — свои значения;
 * нового месяца бюджет и доход наследуются, траты — чистые.
 */
function setActiveMonth(key) {
  if (key === state.cycleKey) return;
  var leaving = state.months.filter(function (m) { return m.key === state.cycleKey; })[0];
  if (leaving) {
    leaving.budget = state.budget;
    leaving.income = state.income;
  } else {
    state.months.push({ key: state.cycleKey, budget: state.budget, income: state.income });
  }
  var coming = state.months.filter(function (m) { return m.key === key; })[0];
  if (coming) {
    state.budget = coming.budget;
    state.income = coming.income;
    state.months = state.months.filter(function (m) { return m.key !== key; });
  }
  state.cycleKey = key;
  renderAll();
}

/* ближайший предыдущий/следующий известный месяц относительно активного */
function prevMonthKey() {
  var cur = keyNum(state.cycleKey), best = null;
  state.months.forEach(function (m) {
    var n = keyNum(m.key);
    if (n < cur && (best === null || n > best)) best = n;
  });
  return best === null ? null : numToKey(best);
}
function nextMonthKey() {
  var cur = keyNum(state.cycleKey), best = null;
  state.months.forEach(function (m) {
    var n = keyNum(m.key);
    if (n > cur && (best === null || n < best)) best = n;
  });
  return best === null ? null : numToKey(best);
}

/* индексы трат за один проход: cycle → категория → подпункт → сумма,
   плюс список трат активного цикла по подпунктам */
var spentIdx = {};
var expIdx = {};

function rebuildSpentIdx() {
  spentIdx = {};
  expIdx = {};
  state.expenses.forEach(function (e) {
    if (!e.cycle) return;
    var m = spentIdx[e.cycle] || (spentIdx[e.cycle] = { _t: 0, cats: {} });
    m._t += e.amount;
    var c = m.cats[e.catId] || (m.cats[e.catId] = { _t: 0, subs: {} });
    c._t += e.amount;
    c.subs[e.subId] = (c.subs[e.subId] || 0) + e.amount;
    if (e.cycle === state.cycleKey) {
      (expIdx[e.subId] || (expIdx[e.subId] = [])).push(e);
    }
  });
}

function monthSpent(key) {
  return spentIdx[key] ? spentIdx[key]._t : 0;
}
function monthSaved(snap) {
  return snap.budget > 0 ? snap.budget - monthSpent(snap.key) : 0;
}

function catById(id) {
  for (var i = 0; i < state.categories.length; i++) {
    if (state.categories[i].id === id) return state.categories[i];
  }
  return null;
}
function subSpent(cat, sub) {
  var m = spentIdx[state.cycleKey];
  return (m && m.cats[cat.id] && m.cats[cat.id].subs[sub.id]) || 0;
}
function catSpent(cat) {
  var m = spentIdx[state.cycleKey];
  return (m && m.cats[cat.id] && m.cats[cat.id]._t) || 0;
}
function totalSpent() {
  return monthSpent(state.cycleKey);
}

/* ═══════════════ хранение (localStorage) ═══════════════ */

var STORE_KEY = 'neon-budget-v1';
var BG_KEY = 'neon-budget-bg';   /* фон отдельно: не гоняется через JSON.stringify при каждом изменении */
var savedBg;                     /* что уже записано в BG_KEY; undefined — надо перезаписать */
var saveWarned = false;
var lastSaveOk = true;

function saveState() {
  var clone = {};
  for (var k in state) clone[k] = state[k];
  clone.v = 1;
  delete clone.bg;
  var ok = true;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(clone)); } catch (e) { ok = false; }
  if (state.bg !== savedBg) {
    try {
      if (state.bg) localStorage.setItem(BG_KEY, state.bg);
      else localStorage.removeItem(BG_KEY);
      savedBg = state.bg;
    } catch (e) { ok = false; }
  }
  lastSaveOk = ok;
  if (!ok && !saveWarned) {
    saveWarned = true;
    var w = $('#save-warn');
    if (w) w.hidden = false;
  }
  return ok;
}

function loadStoredState() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (!raw) return false;
    var st = payloadToState(JSON.parse(raw));
    if (st.bg) {
      /* старый формат: фон лежал внутри основного JSON — при следующем сохранении перенесём в BG_KEY */
      savedBg = undefined;
    } else {
      var b = null;
      try { b = localStorage.getItem(BG_KEY); } catch (e1) { b = null; }
      if (b && b.indexOf('data:image/') === 0) st.bg = b;
      savedBg = st.bg || null;
    }
    applyImported(st, true);
    return true;
  } catch (e) {
    /* не смогли прочитать — сохраним сырую строку, прежде чем первый saveState её затрёт */
    try { var bad = localStorage.getItem(STORE_KEY); if (bad) localStorage.setItem(STORE_KEY + '-broken', bad); } catch (e2) { /* no-op */ }
    return false;
  }
}

/* ═══════════════ слепки (файлы данных) ═══════════════ */

var isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
var FS = isNative ? window.Capacitor.Plugins.Filesystem : null;
var SNAP_DIR = 'График расходов/Слепки';
var SNAP_KEY = 'neon-budget-snap';
var SNAP_KEEP = 30;   // сколько слепков храним: 31-й вытесняет самый старый
var snapState = { hash: 0 };

function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

function hashStr(s) {
  var h = 5381;
  for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h;
}

function loadSnapState() {
  try {
    var p = JSON.parse(localStorage.getItem(SNAP_KEY));
    if (p && typeof p.hash === 'number') snapState = p;
  } catch (e) { /* нет учётки — начнём с нуля */ }
}
function saveSnapState() {
  try { localStorage.setItem(SNAP_KEY, JSON.stringify(snapState)); } catch (e) { /* no-op */ }
}

function snapName(date) { return 'слепок-' + date + '.json'; }

function snapWrite(date, json) {
  return FS.mkdir({ path: SNAP_DIR, directory: 'DOCUMENTS', recursive: true })
    .catch(function () { /* папка уже есть */ })
    .then(function () {
      return FS.writeFile({ path: SNAP_DIR + '/' + snapName(date), directory: 'DOCUMENTS', data: json, encoding: 'UTF8' });
    });
}

/* ротация: держим 30 самых свежих, старейшие удаляем */
function snapRotate() {
  return FS.readdir({ path: SNAP_DIR, directory: 'DOCUMENTS' }).then(function (res) {
    var names = res.files.map(function (f) { return f.name; })
      .filter(function (n) { return /^слепок-\d{4}-\d{2}-\d{2}\.json$/.test(n); })
      .sort();
    var del = [];
    for (var i = 0; i < names.length - SNAP_KEEP; i++) {
      del.push(FS.deleteFile({ path: SNAP_DIR + '/' + names[i], directory: 'DOCUMENTS' }));
    }
    return Promise.all(del);
  }, function () { /* папки нет — нечего вращать */ });
}

/* автослепок: раз в день при изменениях; данные не менялись — не делаем */
function snapHash(payload) {
  var c = {};
  for (var k in payload) c[k] = payload[k];
  delete c.d;
  return hashStr(JSON.stringify(c));
}

function checkAutoSnap() {
  if (!FS) return;
  var payload = buildSnapPayload();
  var json = JSON.stringify(payload);
  var h = snapHash(payload);
  if (h === snapState.hash) return;
  snapWrite(dateStr(new Date()), json)
    .then(function () { return snapRotate(); })
    .then(function () {
      snapState = { hash: h };
      saveSnapState();
      refreshSnapInfo();
    })
    .catch(function () { /* не записалось — повторим при следующем изменении */ });
}

var snapTimer = 0;
function scheduleAutoSnap() {
  if (!FS) return;
  clearTimeout(snapTimer);
  snapTimer = setTimeout(checkAutoSnap, 5000);
}

function fmtBytes(b) {
  if (!isFinite(b) || b <= 0) return '0 КБ';
  if (b < 1024) return b + ' Б';
  if (b < 1048576) return (b / 1024).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' КБ';
  return (b / 1048576).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' МБ';
}

/* вес слепков и список файлов в настройках */
function refreshSnapInfo() {
  if (!FS) return;
  FS.readdir({ path: SNAP_DIR, directory: 'DOCUMENTS' }).then(function (res) {
    var files = res.files.filter(function (f) { return /^слепок-\d{4}-\d{2}-\d{2}\.json$/.test(f.name); });
    files.sort(function (a, b) { return a.name < b.name ? 1 : -1; });
    $('#snap-weight').textContent = 'Вес слепков: ' +
      fmtBytes(files.reduce(function (s, f) { return s + (f.size || 0); }, 0)) +
      ' · ' + files.length + ' шт.';
    var list = $('#snap-list');
    list.innerHTML = '';
    files.forEach(function (f) {
      var row = el('div', 'snap-row');

      var open = el('button', 'snap-open');
      open.type = 'button';
      open.title = 'Открыть слепок';
      open.appendChild(el('span', 'snap-row-date', f.name.slice(7, 17)));
      open.appendChild(el('span', 'snap-row-size', fmtBytes(f.size || 0)));
      open.addEventListener('click', function () {
        FS.readFile({ path: SNAP_DIR + '/' + f.name, directory: 'DOCUMENTS', encoding: 'UTF8' })
          .then(function (r) { previewSnap(r.data, f.name); })
          .catch(function () { showSnapMsg('Не удалось прочитать слепок', true); });
      });

      var share = el('button', 'snap-share', '↗');
      share.type = 'button';
      share.title = 'Передать файл (Telegram, Bluetooth и др.)';
      share.addEventListener('click', function () { shareSnapFile(f.name); });

      row.appendChild(open);
      row.appendChild(share);
      list.appendChild(row);
    });
  }, function () { /* папки ещё нет */ });
}

/* системное «Поделиться» файлом слепка: Telegram, Bluetooth, почта и т.д.
   navigator.share требует свежего клика — File создаём заранее и зовём синхронно */
var snapFiles = {};   /* имя файла → File, созданный в этой сессии */

function showShareError(e) {
  if (e && e.name === 'AbortError') return;
  if (e && e.name === 'NotAllowedError') {
    showSnapMsg('Система не открыла меню «Поделиться» — попробуйте ещё раз или отправьте файл из проводника: Documents/' + SNAP_DIR, true);
  } else {
    showSnapMsg('Не удалось поделиться файлом', true);
  }
}

function shareOneFile(file) {
  if (!(navigator.canShare && navigator.canShare({ files: [file] }))) {
    showSnapMsg('Меню «Поделиться» недоступно на этом устройстве — отправьте файл из проводника: Documents/' + SNAP_DIR, true);
    return;
  }
  try {
    navigator.share({ files: [file], title: 'Слепок бюджета' }).catch(showShareError);
  } catch (e) { showShareError(e); }
}

function shareSnapFile(name) {
  if (snapFiles[name]) { shareOneFile(snapFiles[name]); return; }   /* синхронно из клика */
  FS.readFile({ path: SNAP_DIR + '/' + name, directory: 'DOCUMENTS' })
    .then(function (r) {
      var bin = atob(r.data);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var file = new File([bytes], name, { type: 'application/json' });
      snapFiles[name] = file;
      shareOneFile(file);
    })
    .catch(function () { showSnapMsg('Не удалось прочитать слепок', true); });
}

/* ═══════════════ движок донатов ═══════════════ */

var NS = 'http://www.w3.org/2000/svg';
var R = 140;
var CIRC = 2 * Math.PI * R;
var GAP = 12;

function Donut(svg) {
  this.svg = svg;
  this.g = $('.arcs', svg);
  this.map = {};
}
Donut.prototype.update = function (segs) {
  var map = this.map, g = this.g, keep = {}, acc = 0;
  segs.forEach(function (s) {
    var c = map[s.key];
    if (!c) {
      c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', 160);
      c.setAttribute('cy', 160);
      c.setAttribute('r', R);
      c.setAttribute('class', 'arc ' + (s.cls || ''));
      g.appendChild(c);
      map[s.key] = c;
    }
    keep[s.key] = true;
    c.style.setProperty('--c', s.color);
    var raw = s.frac * CIRC;
    var vis = raw >= CIRC - 1 ? CIRC : (raw > 0 ? Math.max(raw - GAP / 2, 1.5) : 0);
    if (vis <= 0.5) {
      c.setAttribute('stroke-dasharray', '0 ' + CIRC);
      c.style.opacity = 0;
    } else {
      c.setAttribute('stroke-dasharray', vis + ' ' + CIRC);
      c.style.opacity = 1;
    }
    c.setAttribute('stroke-dashoffset', -acc);
    acc += raw;
  });
  Object.keys(map).forEach(function (k) {
    if (!keep[k]) {
      map[k].remove();
      delete map[k];
    }
  });
};

/*
 * Раскладка кольца: 100% = лимит; сегменты по значениям;
 * остаток лимита — зелёный; превышение — красная дуга длиной
 * ровно в долю превышения (потрачено 120% → красного 20%).
 * Без лимита (limit = 0) — нейтральный режим: доли от суммы.
 */
function ringLayout(values, limit) {
  var total = values.reduce(function (s, v) { return s + v; }, 0);
  if (limit > 0) {
    var frac = total / limit;
    if (frac <= 1) {
      return {
        fracs: values.map(function (v) { return v / limit; }),
        green: 1 - frac, red: 0, over: false, total: total
      };
    }
    var over = Math.min(frac - 1, 1);
    var room = 1 - over;
    return {
      fracs: values.map(function (v) { return total > 0 ? v / total * room : 0; }),
      green: 0, red: over, over: true, total: total
    };
  }
  return {
    fracs: total > 0 ? values.map(function (v) { return v / total; }) : values.map(function () { return 0; }),
    green: 0, red: 0, over: false, total: total
  };
}

function buildSegs(entries, limit) {
  var L = ringLayout(entries.map(function (e) { return e.value; }), limit);
  var segs = entries.map(function (e, i) {
    return { key: e.key, cls: 'arc-cat', color: e.color, frac: L.fracs[i] };
  });
  if (limit > 0 && L.green > 0.0005) {
    segs.push({ key: '_green', cls: 'arc-green', color: state.colors.green, frac: L.green });
  }
  if (limit > 0 && L.red > 0.0005) {
    segs.push({ key: '_red', cls: 'arc-red', color: state.colors.red, frac: L.red });
  }
  return { segs: segs, over: L.over, total: L.total };
}

var mainDonut = new Donut($('#main-donut'));
var miniMap = {};

function newDonutSvg() {
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 320 320');
  svg.classList.add('donut');
  var gRot = document.createElementNS(NS, 'g');
  gRot.setAttribute('transform', 'rotate(-90 160 160)');
  var tr = document.createElementNS(NS, 'circle');
  tr.setAttribute('cx', 160); tr.setAttribute('cy', 160); tr.setAttribute('r', R);
  tr.setAttribute('class', 'track');
  var gArcs = document.createElementNS(NS, 'g');
  gArcs.setAttribute('class', 'arcs');
  gRot.appendChild(tr); gRot.appendChild(gArcs);
  svg.appendChild(gRot);
  return svg;
}

/* ═══════════════ экран «Круг» ═══════════════ */

function renderChart() {
  var bud = state.budget;
  var total = totalSpent();
  var main;

  if (bud > 0) {
    main = buildSegs(state.categories.map(function (c) {
      return { key: 'c' + c.id, color: c.color, value: catSpent(c) };
    }), bud);
  } else {
    main = {
      segs: [{ key: '_green', cls: 'arc-green', color: state.colors.green, frac: 1 }],
      over: false, total: total
    };
  }
  mainDonut.update(main.segs);
  $('#main-donut').classList.toggle('over', main.over);

  $('#dc-spent').textContent = fmt(total);
  var badge = $('#dc-badge'), rem = $('#dc-rem');
  if (bud > 0) {
    $('#dc-budget').textContent = 'из ' + fmt(bud);
    badge.hidden = false;
    var pct = Math.round(total / bud * 100);
    badge.textContent = pct + '% бюджета';
    if (main.over) {
      rem.textContent = 'перерасход +' + fmt(total - bud) + ' (+' + (pct - 100) + '%)';
    } else {
      rem.textContent = 'остаток ' + fmt(bud - total);
    }
  } else {
    $('#dc-budget').textContent = 'задайте бюджет';
    badge.hidden = true;
    rem.textContent = '';
  }

  renderMinis();
}

function renderMinis() {
  var grid = $('#mini-grid');
  var seen = {};

  state.categories.forEach(function (cat) {
    seen[cat.id] = true;
    var m = miniMap[cat.id];
    if (!m) {
      var card = el('div', 'card mini-card');
      var wrap = el('div', 'mini-donut-wrap');

      var svg = newDonutSvg();

      var center = el('div', 'mini-center');
      wrap.appendChild(svg);
      wrap.appendChild(center);
      card.appendChild(wrap);
      var nameEl = el('div', 'mini-name');
      var remEl = el('div', 'mini-rem');
      card.appendChild(nameEl);
      card.appendChild(remEl);
      grid.appendChild(card);
      card.addEventListener('click', function () { catInfoModal(cat); });

      m = miniMap[cat.id] = {
        card: card, svg: svg, donut: new Donut(svg),
        center: center, name: nameEl, rem: remEl
      };
    }

    var lim = cat.limit;
    var spent = catSpent(cat);
    var res = buildSegs(cat.subitems.map(function (s) {
      return { key: cat.id + '_' + s.id, color: s.color, value: subSpent(cat, s) };
    }), lim);

    m.donut.update(res.segs);
    m.svg.classList.toggle('over', res.over);
    m.center.textContent = fmtNum(spent) + (lim > 0 ? ' / ' + fmtNum(lim) : '');
    m.name.textContent = cat.name;
    m.name.style.color = cat.color;

    if (lim > 0) {
      if (res.over) {
        m.rem.textContent = 'перерасход +' + fmt(spent - lim);
        m.rem.className = 'mini-rem bad';
      } else {
        m.rem.textContent = 'остаток ' + fmt(lim - spent);
        m.rem.className = 'mini-rem';
      }
    } else {
      m.rem.textContent = '';
      m.rem.className = 'mini-rem';
    }
  });

  Object.keys(miniMap).forEach(function (id) {
    if (!seen[id]) {
      miniMap[id].card.remove();
      delete miniMap[id];
    }
  });
}

function catInfoModal(cat) {
  var lim = cat.limit;
  var spent = catSpent(cat);

  var box = el('div');
  var title = el('div', 'm-title', cat.name);
  title.style.color = cat.color;
  box.appendChild(title);
  box.appendChild(el('div', 'm-text', 'Лимит: ' + (lim > 0 ? fmt(lim) : 'без лимита') + ' · потрачено ' + fmt(spent)));

  var rows = el('div', 'info-rows');
  cat.subitems.forEach(function (sub) {
    var r = el('div', 'info-row');
    r.title = 'Траты подпункта';
    r.addEventListener('click', function () { subExpModal(cat, sub); });
    var dot = el('span', 'bk-dot');
    dot.style.color = sub.color;
    r.appendChild(dot);
    r.appendChild(el('span', 'info-name', sub.name));
    r.appendChild(el('span', 'info-amt', fmt(subSpent(cat, sub))));
    rows.appendChild(r);
  });
  if (!cat.subitems.length) {
    rows.appendChild(el('div', 'exp-empty-sm', 'подпунктов нет'));
  }
  box.appendChild(rows);

  var btns = el('div', 'm-btns');
  var close = el('button', 'btn-ghost', 'Закрыть');
  close.type = 'button';
  close.addEventListener('click', closeModal);
  btns.appendChild(close);
  box.appendChild(btns);

  openModal(box);
}

/* траты одного подпункта за выбранный месяц: правка, удаление, добавление */
function subExpModal(cat, sub) {
  var box = el('div');
  var title = el('div', 'm-title', sub.name);
  title.style.color = sub.color;
  box.appendChild(title);
  box.appendChild(el('div', 'm-text', cat.name + ' · потрачено ' + fmt(subSpent(cat, sub))));

  var rows = el('div', 'info-rows');
  var list = expIdx[sub.id] || [];
  if (!list.length) {
    rows.appendChild(el('div', 'exp-empty-sm', 'трат в этом месяце нет'));
  }
  list.forEach(function (e) {
    var it = el('div', 'exp-item2');
    it.appendChild(el('span', 'exp-amt', fmt(e.amount)));
    var eren = el('button', 'icon-btn', '✎');
    eren.type = 'button';
    eren.title = 'Редактировать';
    eren.addEventListener('click', function () {
      expenseModal(e, { onDone: function () { subExpModal(cat, sub); } });
    });
    var edel = el('button', 'icon-btn danger', '×');
    edel.type = 'button';
    edel.title = 'Удалить трату';
    edel.addEventListener('click', function () {
      state.expenses = state.expenses.filter(function (x) { return x.id !== e.id; });
      renderAll();
      subExpModal(cat, sub);
    });
    it.appendChild(eren);
    it.appendChild(edel);
    rows.appendChild(it);
  });
  box.appendChild(rows);

  var btns = el('div', 'm-btns');
  var back = el('button', 'btn-ghost', 'Назад');
  back.type = 'button';
  back.addEventListener('click', function () { catInfoModal(cat); });
  var add = el('button', 'btn-primary', '+ Трата');
  add.type = 'button';
  add.addEventListener('click', function () {
    expenseModal(null, { catId: cat.id, subId: sub.id, onDone: function () { subExpModal(cat, sub); } });
  });
  btns.appendChild(back);
  btns.appendChild(add);
  box.appendChild(btns);

  openModal(box);
}

/* ═══════════════ экран «Строки» ═══════════════ */

function renderRows() {
  var total = totalSpent(), inc = state.income, bud = state.budget;

  var incInput = $('#income-input');
  if (document.activeElement !== incInput) {
    incInput.value = inc > 0 ? inc : '';
  }
  var budInput = $('#budget-input');
  if (document.activeElement !== budInput) {
    budInput.value = bud > 0 ? bud : '';
  }

  var sum = $('#income-summary');
  sum.innerHTML = '';
  sum.appendChild(document.createTextNode('Потрачено '));
  sum.appendChild(el('b', null, fmt(total)));
  if (bud > 0) {
    sum.appendChild(document.createTextNode(' · бюджет: '));
    if (total <= bud) {
      sum.appendChild(el('span', 'ok', 'остаток ' + fmt(bud - total)));
    } else {
      sum.appendChild(el('span', 'bad', 'перерасход +' + fmt(total - bud)));
    }
  } else {
    sum.appendChild(document.createTextNode(' · бюджет не задан'));
  }
  if (inc > 0) {
    sum.appendChild(document.createTextNode(' · доход: '));
    if (total <= inc) {
      sum.appendChild(el('span', 'ok', 'остаток ' + fmt(inc - total)));
    } else {
      sum.appendChild(el('span', 'bad', 'перерасход +' + fmt(total - inc)));
    }
  } else {
    sum.appendChild(document.createTextNode(' · доход не задан'));
  }

  var tree = $('#cat-tree');
  var focusCat = (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.catId) || null;
  tree.innerHTML = '';
  state.categories.forEach(function (cat) {
    tree.appendChild(buildCatCard(cat));
  });
  if (focusCat) {
    var fi = tree.querySelector('input.num-input[data-cat-id="' + focusCat + '"]');
    if (fi) fi.focus();
  }
  if (!state.categories.length) {
    tree.appendChild(el('div', 'card exp-empty2', 'Категорий пока нет — добавьте первую'));
  }
}

function buildCatCard(cat) {
  var card = el('div', 'card cat-card');
  var spent = catSpent(cat);
  var lim = cat.limit;

  /* заголовок категории */
  var head = el('div', 'cat-head');
  var dot = el('span', 'bk-dot');
  dot.style.color = cat.color;
  head.appendChild(dot);
  head.appendChild(el('span', 'cat-name', cat.name));

  var ren = el('button', 'icon-btn', '✎');
  ren.type = 'button';
  ren.title = 'Переименовать';
  ren.addEventListener('click', function () {
    uiPrompt('Название категории', cat.name, function (name) {
      cat.name = name;
      renderAll();
    });
  });
  var del = el('button', 'icon-btn danger', '×');
  del.type = 'button';
  del.title = 'Удалить категорию';
  del.addEventListener('click', function () { deleteCat(cat); });
  head.appendChild(ren);
  head.appendChild(del);
  card.appendChild(head);

  /* цифры: потрачено / план / остаток */
  var nums = el('div', 'cat-nums');
  var s1 = el('span');
  s1.appendChild(document.createTextNode('потрачено '));
  s1.appendChild(el('b', null, fmt(spent)));
  nums.appendChild(s1);
  if (lim > 0) {
    var s2 = el('span');
    s2.appendChild(document.createTextNode(' · план '));
    s2.appendChild(el('b', null, fmt(lim)));
    nums.appendChild(s2);
    if (spent > lim) {
      nums.appendChild(el('span', 'bad', ' · перерасход +' + fmt(spent - lim)));
    } else {
      nums.appendChild(el('span', null, ' · остаток ' + fmt(lim - spent)));
    }
  }
  card.appendChild(nums);

  /* поле желаемого бюджета */
  var limRow = el('div', 'cat-limit');
  limRow.appendChild(el('span', 'lim-label', 'желаемый бюджет'));
  var wrap = el('div', 'num-wrap');
  var inp = el('input', 'num-input');
  inp.type = 'number';
  inp.min = '0';
  inp.step = 'any';
  inp.inputMode = 'decimal';
  inp.placeholder = 'без лимита';
  inp.value = lim > 0 ? lim : '';
  inp.dataset.catId = cat.id;
  inp.addEventListener('change', function () {
    var v = readMoney(inp);
    if (v !== v) { inp.value = cat.limit > 0 ? cat.limit : ''; shake(inp); return; }
    cat.limit = v;
    renderAll();
  });
  wrap.appendChild(inp);
  wrap.appendChild(el('span', 'suffix', 'Br'));
  limRow.appendChild(wrap);
  card.appendChild(limRow);

  /* подпункты */
  var subs = el('div', 'subs');
  cat.subitems.forEach(function (sub) {
    subs.appendChild(buildSubRow(cat, sub));
  });
  card.appendChild(subs);

  var addSub = el('button', 'btn-sub-add', '+ подпункт');
  addSub.type = 'button';
  addSub.addEventListener('click', function () { addSubDialog(cat); });
  card.appendChild(addSub);

  return card;
}

function buildSubRow(cat, sub) {
  var row = el('div', 'sub-row' + (openSubs[sub.id] ? ' open' : ''));

  var head = el('div', 'sub-head');
  var toggle = el('button', 'sub-toggle', '▶');
  toggle.type = 'button';
  toggle.title = 'Траты подпункта';
  toggle.addEventListener('click', function () {
    openSubs[sub.id] = !openSubs[sub.id];
    row.classList.toggle('open');
  });

  var dot = el('span', 'bk-dot');
  dot.style.color = sub.color;
  var nm = el('span', 'sub-name', sub.name);
  nm.title = sub.name;

  var ren = el('button', 'icon-btn', '✎');
  ren.type = 'button';
  ren.title = 'Переименовать';
  ren.addEventListener('click', function () {
    uiPrompt('Название подпункта', sub.name, function (name) {
      sub.name = name;
      renderAll();
    });
  });
  var del = el('button', 'icon-btn danger', '×');
  del.type = 'button';
  del.title = 'Удалить подпункт';
  del.addEventListener('click', function () { deleteSub(cat, sub); });

  head.appendChild(toggle);
  head.appendChild(dot);
  head.appendChild(nm);
  head.appendChild(el('span', 'sub-sum', fmt(subSpent(cat, sub))));
  head.appendChild(ren);
  head.appendChild(del);
  row.appendChild(head);

  var wrap = el('div', 'exp-wrap');
  var list = expIdx[sub.id] || [];
  if (!list.length) {
    wrap.appendChild(el('div', 'exp-empty-sm', 'трат нет'));
  }
  list.forEach(function (e) {
    var it = el('div', 'exp-item2');
    it.appendChild(el('span', 'exp-amt', fmt(e.amount)));
    var eren = el('button', 'icon-btn', '✎');
    eren.type = 'button';
    eren.title = 'Редактировать';
    eren.addEventListener('click', function () { expenseModal(e); });
    var edel = el('button', 'icon-btn danger', '×');
    edel.type = 'button';
    edel.title = 'Удалить трату';
    edel.addEventListener('click', function () {
      state.expenses = state.expenses.filter(function (x) { return x.id !== e.id; });
      renderAll();
    });
    it.appendChild(eren);
    it.appendChild(edel);
    wrap.appendChild(it);
  });
  row.appendChild(wrap);

  return row;
}

function deleteCat(cat) {
  var n = state.expenses.filter(function (e) { return e.catId === cat.id; }).length;
  uiConfirm('Удалить категорию «' + cat.name + '»?',
    'Уйдут ' + cat.subitems.length + ' подпункт(ов)' + (n ? ' и ' + n + ' трат(а)' : '') + '.',
    function () {
      state.categories = state.categories.filter(function (c) { return c.id !== cat.id; });
      state.expenses = state.expenses.filter(function (e) { return e.catId !== cat.id; });
      renderAll();
    });
}

function deleteSub(cat, sub) {
  var n = state.expenses.filter(function (e) {
    return e.catId === cat.id && e.subId === sub.id;
  }).length;
  uiConfirm('Удалить подпункт «' + sub.name + '»?',
    n ? 'Уйдут ' + n + ' трат(а) этого подпункта.' : '',
    function () {
      cat.subitems = cat.subitems.filter(function (s) { return s.id !== sub.id; });
      state.expenses = state.expenses.filter(function (e) { return e.subId !== sub.id; });
      delete openSubs[sub.id];
      renderAll();
    });
}

function addSubDialog(cat) {
  uiPrompt('Подпункт в «' + cat.name + '»', '', function (name) {
    cat.subitems.push(mkSub(name, shiftHue(cat.color, (cat.subitems.length + 1) * 36)));
    renderAll();
  });
}

/* ═══════════════ экран «Сводка» ═══════════════ */

var MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

function monthTitle(key) {
  var p = key.split('-');
  return MONTHS_RU[((+p[1] - 1) % 12 + 12) % 12] + ' ' + p[0];
}

function monthCatSpent(key, cat) {
  var m = spentIdx[key];
  return (m && m.cats[cat.id] && m.cats[cat.id]._t) || 0;
}
function monthSubSpent(key, cat, sub) {
  var m = spentIdx[key];
  return (m && m.cats[cat.id] && m.cats[cat.id].subs[sub.id]) || 0;
}

function buildMonthCard(snap, active) {
  var card = el('div', 'card sum-month' + (openMonths[snap.key] ? ' open' : '') + (active ? ' sel' : ''));

  var head = el('div', 'sum-head');
  head.title = 'Сделать месяц выбранным';
  head.addEventListener('click', function () { setActiveMonth(snap.key); });
  var toggle = el('button', 'sub-toggle', '▶');
  toggle.type = 'button';
  toggle.title = 'Детали месяца';
  toggle.addEventListener('click', function (e) {
    e.stopPropagation();
    openMonths[snap.key] = !openMonths[snap.key];
    card.classList.toggle('open');
  });
  var name = el('span', 'sum-name', monthTitle(snap.key));

  var saved = monthSaved(snap);
  var right = el('span', 'sum-saved');
  if (snap.budget > 0) {
    if (saved >= 0) {
      right.textContent = 'сохранили ' + fmt(saved);
    } else {
      right.textContent = 'перерасход +' + fmt(-saved);
      right.className = 'sum-saved bad';
    }
  } else {
    right.textContent = 'без бюджета';
    right.className = 'sum-saved none';
  }
  head.appendChild(toggle);
  head.appendChild(name);
  head.appendChild(right);
  card.appendChild(head);

  var body = el('div', 'sum-body');
  var any = false;
  state.categories.forEach(function (cat) {
    var catSum = monthCatSpent(snap.key, cat);
    if (catSum <= 0) return;
    any = true;
    var crow = el('div', 'sum-cat');
    var dot = el('span', 'bk-dot');
    dot.style.color = cat.color;
    crow.appendChild(dot);
    crow.appendChild(el('span', 'sum-cat-name', cat.name));
    crow.appendChild(el('span', 'sum-cat-amt', fmt(catSum)));
    body.appendChild(crow);

    cat.subitems.forEach(function (sub) {
      var subSum = monthSubSpent(snap.key, cat, sub);
      if (subSum <= 0) return;
      var srow = el('div', 'sum-sub');
      srow.appendChild(el('span', 'sum-sub-name', sub.name));
      srow.appendChild(el('span', 'sum-sub-amt', fmt(subSum)));
      body.appendChild(srow);
    });
  });
  if (!any) body.appendChild(el('div', 'exp-empty-sm', 'трат нет'));

  if (active) {
    var del = el('button', 'btn-danger block', 'Удалить месяц');
    del.type = 'button';
    del.title = 'Удалить месяц со всеми тратами';
    del.addEventListener('click', function (e) {
      e.stopPropagation();
      deleteMonth(snap);
    });
    body.appendChild(del);
  }
  card.appendChild(body);

  return card;
}

/* удаление выбранного месяца: траты цикла стираются, история — нет;
   после удаления переходим в предыдущий месяц */
function deleteMonth(snap) {
  var n = state.expenses.filter(function (e) { return e.cycle === snap.key; }).length;
  uiConfirm('Удалить «' + monthTitle(snap.key) + '»?',
    n ? 'Уйдут ' + n + ' трат(а) этого месяца.' : 'Трат в месяце нет.',
    function () {
      state.expenses = state.expenses.filter(function (e) { return e.cycle !== snap.key; });
      state.months = state.months.filter(function (m) { return m.key !== snap.key; });
      delete openMonths[snap.key];
      var prev = prevMonthKey() || numToKey(keyNum(snap.key) - 1);
      if (prev !== snap.key) {
        var coming = state.months.filter(function (m) { return m.key === prev; })[0];
        if (coming) {
          state.budget = coming.budget;
          state.income = coming.income;
          state.months = state.months.filter(function (m) { return m.key !== prev; });
        }
        state.cycleKey = prev;
      }
      renderAll();
    });
}

/* месяцы года выбранного месяца: снапшоты истории + сам выбранный */
function yearOfKey(key) { return key.split('-')[0]; }

function yearSnaps() {
  var year = yearOfKey(state.cycleKey);
  var snaps = state.months.filter(function (m) { return m.key !== state.cycleKey && yearOfKey(m.key) === year; })
    .map(function (m) { return { key: m.key, budget: m.budget, income: m.income }; });
  snaps.push({ key: state.cycleKey, budget: state.budget, income: state.income });
  snaps.sort(function (a, b) { return keyNum(b.key) - keyNum(a.key); });
  return snaps;
}

/* итог закрытых месяцев одного года (перерасход — в минус) */
function yearSavedFor(year) {
  return state.months.reduce(function (s, m) {
    return yearOfKey(m.key) === year ? s + monthSaved(m) : s;
  }, 0);
}

/* заголовок-разделитель года в сводке */
function yearHeader(y, saved) {
  var head = el('div', 'sum-year');
  head.appendChild(el('span', 'sum-year-name', y));
  head.appendChild(el('span', saved >= 0 ? 'ok' : 'bad',
    saved >= 0 ? 'сохранили ' + fmt(saved) : '−' + fmt(-saved)));
  return head;
}

function renderSummary() {
  var year = yearOfKey(state.cycleKey);
  var yearSaved = yearSnaps().reduce(function (s, m) { return s + monthSaved(m); }, 0);
  var total = $('#sum-total');
  total.innerHTML = '';
  total.appendChild(document.createTextNode('Сохранили за ' + year + ' год: '));
  if (yearSaved >= 0) {
    total.appendChild(el('span', 'ok', fmt(yearSaved)));
  } else {
    total.appendChild(el('span', 'bad', '−' + fmt(-yearSaved)));
  }

  $('#btn-month-prev').disabled = prevMonthKey() === null;
  $('#sum-nav-month').textContent = monthTitle(state.cycleKey);

  /* вся история по годам сверху вниз: текущий год первым, старые не пропадают */
  var list = $('#sum-months');
  list.innerHTML = '';
  var entries = [{ key: state.cycleKey, budget: state.budget, income: state.income }]
    .concat(state.months.filter(function (m) { return m.key !== state.cycleKey; }))
    .sort(function (a, b) { return keyNum(b.key) - keyNum(a.key); });
  var lastYear = null;
  entries.forEach(function (m) {
    var y = yearOfKey(m.key);
    if (y !== lastYear) {
      lastYear = y;
      list.appendChild(yearHeader(y, y === year ? yearSaved : yearSavedFor(y)));
    }
    list.appendChild(buildMonthCard(m, m.key === state.cycleKey));
  });
}

/* клик по итогу: круг года и все его траты по убыванию */
function yearModal() {
  var snaps = yearSnaps();
  var year = yearOfKey(state.cycleKey);
  var spent = snaps.reduce(function (s, m) { return s + monthSpent(m.key); }, 0);
  var saved = snaps.reduce(function (s, m) { return s + monthSaved(m); }, 0);

  var box = el('div');
  box.appendChild(el('div', 'm-title', year + ' год'));
  box.appendChild(el('div', 'm-text',
    'Потрачено ' + fmt(spent) + ' · ' +
    (saved >= 0 ? 'сохранили ' + fmt(saved) : 'перерасход +' + fmt(-saved))));

  var wrap = el('div', 'donut-wrap donut-main');
  var svg = newDonutSvg();
  var donut = new Donut(svg);
  var center = el('div', 'donut-center');
  center.appendChild(el('span', 'dc-label', 'За год'));
  center.appendChild(el('span', 'dc-spent', fmt(spent)));
  wrap.appendChild(svg);
  wrap.appendChild(center);
  box.appendChild(wrap);

  var res = buildSegs(state.categories.map(function (c) {
    return {
      key: 'c' + c.id,
      color: c.color,
      value: snaps.reduce(function (s, m) { return s + monthCatSpent(m.key, c); }, 0)
    };
  }), 0);
  donut.update(res.segs);

  var rows = [];
  state.expenses.forEach(function (e) {
    if (!e.cycle || yearOfKey(e.cycle) !== year) return;
    var cat = catById(e.catId);
    if (!cat) return;
    var sub = null;
    cat.subitems.forEach(function (s) { if (s.id === e.subId) sub = s; });
    rows.push({ e: e, cat: cat, sub: sub });
  });
  rows.sort(function (a, b) { return b.e.amount - a.e.amount; });

  var list = el('div', 'info-rows');
  if (!rows.length) {
    list.appendChild(el('div', 'exp-empty-sm', 'трат за год нет'));
  }
  rows.forEach(function (r) {
    var row = el('div', 'info-row');
    var dot = el('span', 'bk-dot');
    dot.style.color = r.cat.color;
    row.appendChild(dot);
    row.appendChild(el('span', 'info-name',
      r.cat.name + ' · ' + (r.sub ? r.sub.name : '?') + ' · ' + monthTitle(r.e.cycle)));
    row.appendChild(el('span', 'info-amt', fmt(r.e.amount)));
    list.appendChild(row);
  });
  box.appendChild(list);

  var btns = el('div', 'm-btns');
  var close = el('button', 'btn-ghost', 'Закрыть');
  close.type = 'button';
  close.addEventListener('click', closeModal);
  btns.appendChild(close);
  box.appendChild(btns);

  openModal(box);
}

/* ═══════════════ экран «Настройки» ═══════════════ */

var UI_COLOR_DEFS = [
  ['pink', 'Акцент 1'], ['cyan', 'Акцент 2'], ['violet', 'Акцент 3'],
  ['text', 'Текст'], ['muted', 'Второстеп.']
];

function applyUiColors() {
  UI_COLOR_DEFS.forEach(function (d) {
    document.documentElement.style.setProperty('--' + d[0], state.ui[d[0]]);
  });
}

var lastBg = null;

function applyBg() {
  var b = $('.bg-photo');
  if (!b) return;
  if (state.bg) {
    if (state.bg !== lastBg) {
      b.style.backgroundImage = 'url(' + state.bg + ')';
      lastBg = state.bg;
    }
    b.hidden = false;
  } else {
    b.hidden = true;
    lastBg = null;
  }
}

function fileToBg(file, cb) {
  var fr = new FileReader();
  fr.onload = function () {
    var img = new Image();
    img.onload = function () {
      var max = 1600;
      var k = Math.min(1, max / Math.max(img.width, img.height));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * k));
      cv.height = Math.max(1, Math.round(img.height * k));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#07070f';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      cb(cv.toDataURL('image/jpeg', 0.82));
    };
    img.src = fr.result;
  };
  fr.readAsDataURL(file);
}

function renderSettings() {
  var nameInput = $('#name-input');
  if (document.activeElement !== nameInput) {
    nameInput.value = state.profileName;
  }
  var gBtn = $('#color-green'), rBtn = $('#color-red');
  gBtn.style.background = state.colors.green;
  gBtn.style.setProperty('--swatch', state.colors.green);
  rBtn.style.background = state.colors.red;
  rBtn.style.setProperty('--swatch', state.colors.red);

  var uiList = $('#ui-colors');
  uiList.innerHTML = '';
  UI_COLOR_DEFS.forEach(function (d) {
    var key = d[0];
    var lab = el('label', 'accent-item');
    var sw = el('button', 'swatch');
    sw.type = 'button';
    sw.title = 'Цвет: ' + d[1];
    sw.style.background = state.ui[key];
    sw.style.setProperty('--swatch', state.ui[key]);
    sw.addEventListener('click', function () {
      colorPickerModal(state.ui[key], function (hex2) {
        state.ui[key] = hex2;
        renderAll();
      });
    });
    lab.appendChild(sw);
    lab.appendChild(el('span', null, d[1]));
    uiList.appendChild(lab);
  });

  $('#btn-bg-reset').hidden = !state.bg;

  var list = $('#colors-list');
  list.innerHTML = '';
  state.categories.forEach(function (cat) {
    var group = el('div', 'colors-group');
    var row = el('div', 'color-row catrow');
    var cin = el('button', 'swatch');
    cin.type = 'button';
    cin.title = 'Цвет категории';
    cin.style.background = cat.color;
    cin.style.setProperty('--swatch', cat.color);
    cin.addEventListener('click', function () {
      colorPickerModal(cat.color, function (hex2) {
        cat.color = hex2;
        renderAll();
      });
    });
    row.appendChild(cin);
    row.appendChild(el('span', 'color-name', cat.name));
    group.appendChild(row);

    cat.subitems.forEach(function (sub) {
      var srow = el('div', 'color-row subrow');
      var sin = el('button', 'swatch');
      sin.type = 'button';
      sin.title = 'Цвет подпункта';
      sin.style.background = sub.color;
      sin.style.setProperty('--swatch', sub.color);
      sin.addEventListener('click', function () {
        colorPickerModal(sub.color, function (hex2) {
          sub.color = hex2;
          renderAll();
        });
      });
      srow.appendChild(sin);
      srow.appendChild(el('span', 'color-name', sub.name));
      group.appendChild(srow);
    });
    list.appendChild(group);
  });

  /* слепки: в нативе папка в проводнике, в браузере — скачивание файлом */
  $('#snap-path').textContent = isNative
    ? 'Папка на телефоне: Documents/' + SNAP_DIR + ' (слепок пишется раз в день при изменениях)'
    : 'В браузере автослепков нет: «Сделать слепок» скачивает файл, «Импортировать» — выбирает файл.';
  $('#snap-weight').textContent = '';
  if (isNative) refreshSnapInfo();
}

/* ═══════════════ данные: парсинг / импорт ═══════════════ */

/* тело слепка: формат v2 — только суть, короткие ключи и массивы;
   цвета, фон и имя профиля не входят, ключи месяцев не повторяются —
   траты ссылаются на них индексом */
function buildSnapPayload() {
  var keys = state.months.map(function (m) { return m.key; });
  if (keys.indexOf(state.cycleKey) < 0) keys.push(state.cycleKey);
  state.expenses.forEach(function (e) {
    if (typeof e.cycle === 'string' && /^\d{4}-\d{1,2}$/.test(e.cycle) && keys.indexOf(e.cycle) < 0) keys.push(e.cycle);
  });
  return {
    v: 2,
    d: dateStr(new Date()),
    i: state.income,
    b: state.budget,
    c: state.cycleKey,
    m: state.months.map(function (m) { return [m.key, m.budget, m.income]; }),
    k: state.categories.map(function (c) {
      return [c.id, c.name, c.limit, c.subitems.map(function (s) { return [s.id, s.name]; })];
    }),
    e: state.expenses.map(function (e) {
      return [e.id, e.catId, e.subId, e.amount, keys.indexOf(e.cycle)];
    }),
    y: keys
  };
}

/* v2 → общий вид v1; валидацию полей делает payloadToState */
function v2ToV1(p) {
  var keys = (Array.isArray(p.y) ? p.y : []).filter(function (k) {
    return typeof k === 'string' && /^\d{4}-\d{1,2}$/.test(k);
  });
  var st = {
    v: 1,
    name: p.n,
    income: p.i,
    budget: p.b,
    cycleKey: (typeof p.c === 'string' && keys.indexOf(p.c) >= 0) ? p.c : null,
    months: [],
    categories: [],
    expenses: []
  };
  (Array.isArray(p.m) ? p.m : []).forEach(function (a) {
    if (Array.isArray(a) && keys.indexOf(a[0]) >= 0) {
      st.months.push({ key: a[0], budget: +a[1], income: +a[2] });
    }
  });
  (Array.isArray(p.k) ? p.k : []).forEach(function (a) {
    if (!Array.isArray(a)) return;
    st.categories.push({
      id: a[0], name: a[1], limit: a[2],
      subitems: (Array.isArray(a[3]) ? a[3] : []).map(function (s) {
        return { id: s[0], name: s[1] };
      })
    });
  });
  (Array.isArray(p.e) ? p.e : []).forEach(function (a) {
    if (!Array.isArray(a)) return;
    var idx = a[4];
    if (typeof idx !== 'number' || idx % 1 !== 0 || idx < 0 || idx >= keys.length) return;
    st.expenses.push({ id: a[0], catId: a[1], subId: a[2], amount: a[3], cycle: keys[idx] });
  });
  return st;
}

function payloadToState(p) {
  if (p && p.v === 2) p = v2ToV1(p);
  if (!p || p.v !== 1 || !Array.isArray(p.categories)) throw new Error('код повреждён');

  var st = {
    profileName: (typeof p.name === 'string' && p.name.trim()) ? p.name.trim().slice(0, 40)
      : ((typeof p.profileName === 'string' && p.profileName.trim()) ? p.profileName.trim().slice(0, 40) : 'Импорт'),
    income: (isFinite(+p.income) && +p.income > 0) ? +p.income : 0,
    budget: (isFinite(+p.budget) && +p.budget > 0) ? +p.budget : 0,
    cycleKey: (typeof p.cycleKey === 'string' && /^\d{4}-\d{1,2}$/.test(p.cycleKey)) ? p.cycleKey : null,
    months: [],
    colors: {
      green: isHexColor(p.colors && p.colors.green) ? p.colors.green : '#28273a',
      red: isHexColor(p.colors && p.colors.red) ? p.colors.red : '#ff2244'
    },
    ui: {
      pink: isHexColor(p.ui && p.ui.pink) ? p.ui.pink : '#ff2e88',
      cyan: isHexColor(p.ui && p.ui.cyan) ? p.ui.cyan : '#00e5ff',
      violet: isHexColor(p.ui && p.ui.violet) ? p.ui.violet : '#b26bff',
      text: isHexColor(p.ui && p.ui.text) ? p.ui.text : '#e8ecff',
      muted: isHexColor(p.ui && p.ui.muted) ? p.ui.muted : '#7d86ad'
    },
    bg: (typeof p.bg === 'string' && p.bg.indexOf('data:image/') === 0) ? p.bg : null,
    categories: p.categories.map(function (c, i) {
      var catColor = isHexColor(c.color) ? c.color : CAT_PALETTE[i % CAT_PALETTE.length];
      return {
        id: +c.id || uid(),
        name: String(c.name || 'Категория').slice(0, 40),
        color: catColor,
        limit: (+c.limit > 0) ? +c.limit : 0,
        subitems: (Array.isArray(c.subitems) ? c.subitems : []).map(function (s, j) {
          return {
            id: +s.id || uid(),
            name: String(s.name || 'Пункт').slice(0, 40),
            color: isHexColor(s.color) ? s.color : shiftHue(catColor, (j + 1) * 36)
          };
        })
      };
    }),
    expenses: []
  };

  (Array.isArray(p.months) ? p.months : []).forEach(function (m) {
    if (m && typeof m.key === 'string' && /^\d{4}-\d{1,2}$/.test(m.key)) {
      st.months.push({ key: m.key, budget: (+m.budget > 0) ? +m.budget : 0, income: (+m.income > 0) ? +m.income : 0 });
    }
  });

  st.expenses = (Array.isArray(p.expenses) ? p.expenses : []).map(function (e) {
    return { id: +e.id || uid(), catId: +e.catId, subId: +e.subId, amount: +e.amount,
      cycle: (typeof e.cycle === 'string' && /^\d{4}-\d{1,2}$/.test(e.cycle)) ? e.cycle : null };
  }).filter(function (e) {
    if (!(e.amount > 0) || !e.catId || !e.subId) return false;
    var cat = null;
    st.categories.forEach(function (c) { if (c.id === e.catId) cat = c; });
    if (!cat) return false;
    var ok = false;
    cat.subitems.forEach(function (s) { if (s.id === e.subId) ok = true; });
    return ok;
  });
  if (!st.cycleKey) st.cycleKey = cycleKeyFor(new Date());
  st.expenses.forEach(function (e) { if (!e.cycle) e.cycle = st.cycleKey; });
  st.months = st.months.filter(function (m, i, arr) {
    return m.key !== st.cycleKey && !arr.some(function (x, j) { return j < i && x.key === m.key; });
  });

  return st;
}

/* слепок → состояние: данные из файла, личные настройки устройства не трогаем */
function parseSnap(text) {
  var p = JSON.parse(text);
  if (!p || p.v !== 2 || !Array.isArray(p.k)) throw new Error('это не слепок приложения');
  var st = payloadToState(p);
  st.profileName = state.profileName;
  st.colors = state.colors;
  st.ui = state.ui;
  st.bg = state.bg;
  st.snapDate = (typeof p.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.d)) ? p.d : '';
  return st;
}

function showSnapMsg(text, bad) {
  var msg = $('#import-msg');
  msg.textContent = text;
  msg.className = 'import-msg ' + (bad ? 'bad' : 'ok');
}

function previewSnap(text, name) {
  var preview = $('#import-preview');
  var applyBtn = $('#btn-import-apply');
  var st;
  try {
    st = parseSnap(text);
  } catch (e) {
    pendingImport = null;
    preview.hidden = true;
    applyBtn.hidden = true;
    showSnapMsg('Ошибка: ' + e.message, true);
    return;
  }

  pendingImport = st;
  var snapSpent = st.expenses.reduce(function (s, e) { return s + e.amount; }, 0);
  var snapSubs = st.categories.reduce(function (s, c) { return s + c.subitems.length; }, 0);
  var curSpent = state.expenses.reduce(function (s, e) { return s + e.amount; }, 0);
  var curSubs = state.categories.reduce(function (s, c) { return s + c.subitems.length; }, 0);

  preview.innerHTML = '';
  function line(label, value) {
    var d = el('div');
    d.appendChild(document.createTextNode(label + ' '));
    d.appendChild(el('b', null, value));
    preview.appendChild(d);
  }
  /* разница «сейчас → в слепке»; совпадает — просто значение */
  function diffLine(label, cur, snap, show) {
    var d = el('div');
    d.appendChild(document.createTextNode(label + ' '));
    if (cur === snap) {
      d.appendChild(el('b', null, show(cur)));
    } else {
      d.appendChild(document.createTextNode(show(cur) + ' → '));
      d.appendChild(el('b', null, show(snap)));
    }
    preview.appendChild(d);
  }

  line('Слепок:', st.snapDate || name);
  diffLine('Доход:', state.income, st.income, fmt);
  diffLine('Бюджет:', state.budget, st.budget, fmt);
  diffLine('Категорий:', state.categories.length, st.categories.length, String);
  diffLine('Подпунктов:', curSubs, snapSubs, String);
  diffLine('Месяцев истории:', state.months.length, st.months.length, String);
  var expD = el('div');
  expD.appendChild(document.createTextNode('Трат: ' + state.expenses.length + ' на ' + fmt(curSpent)));
  if (st.expenses.length !== state.expenses.length || Math.abs(snapSpent - curSpent) > 0.005) {
    expD.appendChild(document.createTextNode(' → '));
    expD.appendChild(el('b', null, st.expenses.length + ' на ' + fmt(snapSpent)));
  }
  preview.appendChild(expD);

  /* что появится и что исчезнет при замене */
  var curNames = {}, snapNames = {};
  state.categories.forEach(function (c) { curNames[c.name] = true; });
  st.categories.forEach(function (c) { snapNames[c.name] = true; });
  var added = st.categories.filter(function (c) { return !curNames[c.name]; }).map(function (c) { return c.name; });
  var removed = state.categories.filter(function (c) { return !snapNames[c.name]; }).map(function (c) { return c.name; });
  if (added.length) preview.appendChild(el('div', 'diff-add', 'Появятся: ' + added.join(', ')));
  if (removed.length) preview.appendChild(el('div', 'diff-del', 'Исчезнут: ' + removed.join(', ')));

  preview.hidden = false;
  applyBtn.hidden = false;
  showSnapMsg('Заменить данные этим слепком?', false);
}

function applyImported(st, silent) {
  var mx = 0;
  st.categories.forEach(function (c) {
    mx = Math.max(mx, c.id);
    c.subitems.forEach(function (s) { mx = Math.max(mx, s.id); });
  });
  st.expenses.forEach(function (e) { mx = Math.max(mx, e.id); });
  seq = Math.max(seq, mx);

  state = st;
  openSubs = {};
  openMonths = {};
  pendingImport = null;

  $('#mini-grid').innerHTML = '';
  miniMap = {};

  if (!silent) renderAll();
}

/* ═══════════════ модалки ═══════════════ */

var modalEl = $('#modal');
var modalBox = $('#modal-box');

var modalTimer = null;

function openModal(node) {
  if (modalTimer) {
    clearTimeout(modalTimer);
    modalTimer = null;
  }
  modalBox.innerHTML = '';
  modalBox.appendChild(node);
  modalEl.hidden = false;
  requestAnimationFrame(function () { modalEl.classList.add('open'); });
}
function closeModal() {
  modalEl.classList.remove('open');
  if (modalTimer) clearTimeout(modalTimer);
  modalTimer = setTimeout(function () {
    modalEl.hidden = true;
    modalBox.innerHTML = '';
    modalTimer = null;
  }, 180);
}
modalEl.addEventListener('click', function (e) {
  if (e.target === modalEl) closeModal();
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && !modalEl.hidden) closeModal();
});

function uiPrompt(title, value, cb) {
  var box = el('div');
  box.appendChild(el('div', 'm-title', title));
  var inp = el('input', 'text-input m-gap');
  inp.type = 'text';
  inp.maxLength = 40;
  inp.value = value || '';
  inp.spellcheck = false;
  box.appendChild(inp);

  var btns = el('div', 'm-btns');
  var cancel = el('button', 'btn-ghost', 'Отмена');
  cancel.type = 'button';
  cancel.addEventListener('click', closeModal);
  var ok = el('button', 'btn-primary', 'ОК');
  ok.type = 'button';
  function submit() {
    var v = inp.value.trim();
    if (!v) { shake(inp); return; }
    closeModal();
    cb(v);
  }
  ok.addEventListener('click', submit);
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submit();
  });
  btns.appendChild(cancel);
  btns.appendChild(ok);
  box.appendChild(btns);

  openModal(box);
  inp.focus();
  inp.select();
}

function uiConfirm(title, text, cb) {
  var box = el('div');
  box.appendChild(el('div', 'm-title', title));
  if (text) box.appendChild(el('div', 'm-text', text));

  var btns = el('div', 'm-btns');
  var cancel = el('button', 'btn-ghost', 'Отмена');
  cancel.type = 'button';
  cancel.addEventListener('click', closeModal);
  var ok = el('button', 'btn-danger', 'Удалить');
  ok.type = 'button';
  ok.addEventListener('click', function () {
    closeModal();
    cb();
  });
  btns.appendChild(cancel);
  btns.appendChild(ok);
  box.appendChild(btns);

  openModal(box);
}

function colorPickerModal(initial, cb) {
  var h0 = rgbToHsv(hexToRgb(initial)[0], hexToRgb(initial)[1], hexToRgb(initial)[2]);
  var cur = { h: h0[0], s: h0[1], v: h0[2] };

  var box = el('div');
  box.appendChild(el('div', 'm-title', 'Выбор цвета'));

  var area = el('div', 'cp-area');
  var dot = el('div', 'cp-dot');
  area.appendChild(dot);
  box.appendChild(area);

  var hue = el('input', 'cp-hue');
  hue.type = 'range';
  hue.min = '0';
  hue.max = '360';
  hue.step = '1';
  box.appendChild(hue);

  var row = el('div', 'cp-row');
  var prev = el('div', 'cp-preview');
  var hex = el('input', 'text-input cp-hex');
  hex.type = 'text';
  hex.maxLength = 7;
  hex.spellcheck = false;
  hex.placeholder = '#ff2e88';
  row.appendChild(prev);
  row.appendChild(hex);
  box.appendChild(row);

  function curHex() { return hsvToHex(cur.h, cur.s, cur.v); }
  function draw() {
    area.style.background =
      'linear-gradient(to top, #000, rgba(0,0,0,0)), ' +
      'linear-gradient(to right, #fff, rgba(255,255,255,0)), ' +
      hsvToHex(cur.h, 1, 1);
    dot.style.left = (cur.s * 100) + '%';
    dot.style.top = ((1 - cur.v) * 100) + '%';
    dot.style.background = curHex();
    hue.value = String(Math.round(cur.h));
    prev.style.background = curHex();
    prev.style.boxShadow = '0 0 14px ' + curHex();
    if (document.activeElement !== hex) hex.value = curHex();
  }
  function areaPick(e) {
    var r = area.getBoundingClientRect();
    cur.s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    cur.v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    draw();
  }
  area.addEventListener('pointerdown', function (e) {
    area.setPointerCapture(e.pointerId);
    areaPick(e);
    function move(ev) { areaPick(ev); }
    function up() {
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerup', up);
    }
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerup', up);
  });
  hue.addEventListener('input', function () {
    cur.h = +this.value;
    draw();
  });
  hex.addEventListener('change', function () {
    var v = this.value.trim().toLowerCase();
    if (isHexColor(v)) {
      var c = hexToRgb(v);
      var r = rgbToHsv(c[0], c[1], c[2]);
      cur = { h: r[0], s: r[1], v: r[2] };
    } else {
      shake(hex);
    }
    this.value = curHex();
    draw();
  });

  var btns = el('div', 'm-btns');
  var cancel = el('button', 'btn-ghost', 'Отмена');
  cancel.type = 'button';
  cancel.addEventListener('click', closeModal);
  var ok = el('button', 'btn-primary', 'ОК');
  ok.type = 'button';
  ok.addEventListener('click', function () {
    closeModal();
    cb(curHex());
  });
  btns.appendChild(cancel);
  btns.appendChild(ok);
  box.appendChild(btns);

  openModal(box);
  draw();
}

function expenseModal(exp, opts) {
  opts = opts || {};
  var editing = !!exp;
  var selCatId = editing ? exp.catId : (opts.catId || (state.categories[0] ? state.categories[0].id : null));
  var selSubId = editing ? exp.subId : (opts.subId || null);
  var newMode = false;

  var box = el('div');
  box.appendChild(el('div', 'm-title', editing ? 'Редактировать трату' : 'Новая трата'));

  if (!state.categories.length) {
    box.appendChild(el('div', 'm-text', 'Сначала создайте категорию на экране «Строки».'));
    var b0 = el('div', 'm-btns');
    var c0 = el('button', 'btn-ghost', 'Понятно');
    c0.type = 'button';
    c0.addEventListener('click', closeModal);
    b0.appendChild(c0);
    box.appendChild(b0);
    openModal(box);
    return;
  }

  box.appendChild(el('span', 'field-label', 'Категория'));
  var catRow = el('div', 'cat-pills');
  box.appendChild(catRow);

  box.appendChild(el('span', 'field-label', 'Подпункт'));
  var subRow = el('div', 'cat-pills');
  box.appendChild(subRow);

  var newWrap = el('div', 'money-input m-gap');
  newWrap.hidden = true;
  var newInp = el('input');
  newInp.type = 'text';
  newInp.maxLength = 40;
  newInp.placeholder = 'название подпункта';
  newInp.spellcheck = false;
  newWrap.appendChild(newInp);
  box.appendChild(newWrap);

  box.appendChild(el('span', 'field-label', 'Сумма'));
  var amtWrap = el('div', 'money-input');
  var amt = el('input');
  amt.type = 'number';
  amt.min = '0';
  amt.step = 'any';
  amt.inputMode = 'decimal';
  amt.placeholder = '0';
  amt.autocomplete = 'off';
  if (editing) amt.value = exp.amount;
  amtWrap.appendChild(amt);
  amtWrap.appendChild(el('span', 'suffix', 'Br'));
  box.appendChild(amtWrap);

  function drawCats() {
    catRow.innerHTML = '';
    state.categories.forEach(function (c) {
      var p = el('button', 'pill' + (c.id === selCatId ? ' active' : ''), c.name);
      p.type = 'button';
      p.style.setProperty('--pill-c', c.color);
      p.style.setProperty('--pill-glow', hexToGlow(c.color));
      p.addEventListener('click', function () {
        selCatId = c.id;
        selSubId = null;
        newMode = false;
        drawCats();
        drawSubs();
      });
      catRow.appendChild(p);
    });
  }

  function drawSubs() {
    var cat = catById(selCatId);
    if (!cat) return;
    if (!cat.subitems.length) newMode = true;
    if (!newMode && selSubId == null) selSubId = cat.subitems[0].id;

    subRow.innerHTML = '';
    cat.subitems.forEach(function (s) {
      var p = el('button', 'pill' + (s.id === selSubId && !newMode ? ' active' : ''), s.name);
      p.type = 'button';
      p.style.setProperty('--pill-c', s.color);
      p.style.setProperty('--pill-glow', hexToGlow(s.color));
      p.addEventListener('click', function () {
        selSubId = s.id;
        newMode = false;
        drawSubs();
      });
      subRow.appendChild(p);
    });
    var plus = el('button', 'pill pill-new' + (newMode ? ' active' : ''), '＋ новый');
    plus.type = 'button';
    plus.addEventListener('click', function () {
      newMode = true;
      selSubId = null;
      drawSubs();
      newInp.focus();
    });
    subRow.appendChild(plus);

    newWrap.hidden = !newMode;
    if (newMode) {
      plus.style.setProperty('--pill-c', '#00e5ff');
      plus.style.setProperty('--pill-glow', 'rgba(0,229,255,.25)');
    }
  }

  function save() {
    var cat = catById(selCatId);
    if (!cat) { shake(catRow); return; }

    var amount = parseFloat(amt.value);
    if (!isFinite(amount) || amount <= 0) {
      shake(amtWrap);
      amt.focus();
      return;
    }

    var subId = selSubId;
    if (newMode) {
      var nm = newInp.value.trim();
      if (!nm) { shake(newWrap); newInp.focus(); return; }
      var sub = mkSub(nm, shiftHue(cat.color, (cat.subitems.length + 1) * 36));
      cat.subitems.push(sub);
      subId = sub.id;
    } else if (!subId) {
      shake(subRow);
      return;
    }

    if (editing) {
      exp.catId = cat.id;
      exp.subId = subId;
      exp.amount = amount;
      exp.cycle = state.cycleKey;
    } else {
      state.expenses.push({ id: uid(), catId: cat.id, subId: subId, amount: amount, cycle: state.cycleKey });
    }
    closeModal();
    renderAll();
    if (opts.onDone) opts.onDone();
  }

  var btns = el('div', 'm-btns');
  if (editing) {
    var del = el('button', 'btn-danger', 'Удалить');
    del.type = 'button';
    del.addEventListener('click', function () {
      state.expenses = state.expenses.filter(function (x) { return x.id !== exp.id; });
      closeModal();
      renderAll();
      if (opts.onDone) opts.onDone();
    });
    btns.appendChild(del);
  }
  var cancel = el('button', 'btn-ghost', 'Отмена');
  cancel.type = 'button';
  cancel.addEventListener('click', closeModal);
  var ok = el('button', 'btn-primary', editing ? 'Сохранить' : 'Добавить');
  ok.type = 'button';
  ok.addEventListener('click', save);
  amt.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') save();
  });
  btns.appendChild(cancel);
  btns.appendChild(ok);
  box.appendChild(btns);

  drawCats();
  drawSubs();
  openModal(box);
  amt.focus();
}

/* ═══════════════ навигация и запуск ═══════════════ */

/* ради FPS перерисовываем только видимый экран */
function renderScreen(name) {
  if (name === 'chart') renderChart();
  else if (name === 'rows') renderRows();
  else if (name === 'summary') renderSummary();
  else if (name === 'settings') renderSettings();
}

function goScreen(name) {
  document.body.dataset.screen = name;
  $$('.screen').forEach(function (s) { s.classList.remove('active'); });
  $('#screen-' + name).classList.add('active');
  $$('.tab-btn').forEach(function (b) {
    b.classList.toggle('active', b.dataset.go === name);
  });
  renderScreen(name);
}

function renderAll() {
  rebuildSpentIdx();
  applyUiColors();
  document.documentElement.style.setProperty('--green', state.colors.green);
  document.documentElement.style.setProperty('--red', state.colors.red);
  applyBg();
  renderScreen(document.body.dataset.screen);
  saveState();
  scheduleAutoSnap();
}

$$('.tab-btn').forEach(function (b) {
  b.addEventListener('click', function () { goScreen(b.dataset.go); });
});

$('#tab-add').addEventListener('click', function () { expenseModal(null); });

$('.sum-total-card').addEventListener('click', yearModal);

$('#income-input').addEventListener('change', function () {
  var v = readMoney(this);
  if (v !== v) { this.value = state.income > 0 ? state.income : ''; shake(this); return; }
  state.income = v;
  renderAll();
});

$('#budget-input').addEventListener('change', function () {
  var v = readMoney(this);
  if (v !== v) { this.value = state.budget > 0 ? state.budget : ''; shake(this); return; }
  state.budget = v;
  renderAll();
});

$('#btn-month-prev').addEventListener('click', function () {
  var k = prevMonthKey();
  if (!k) { shake(this); return; }
  setActiveMonth(k);
});
$('#btn-month-next').addEventListener('click', function () {
  setActiveMonth(nextMonthKey() || numToKey(keyNum(state.cycleKey) + 1));
});

$('#btn-bg-pick').addEventListener('click', function () {
  $('#bg-file').click();
});
$('#bg-file').addEventListener('change', function () {
  var f = this.files && this.files[0];
  this.value = '';
  if (!f || f.type.indexOf('image/') !== 0) return;
  fileToBg(f, function (dataUrl) {
    var prev = state.bg;
    state.bg = dataUrl;
    renderAll();
    if (!lastSaveOk) { state.bg = prev; renderAll(); }
  });
});
$('#btn-bg-reset').addEventListener('click', function () {
  state.bg = null;
  renderAll();
});

$('#btn-add-cat').addEventListener('click', function () {
  uiPrompt('Новая категория', '', function (name) {
    state.categories.push({ id: uid(), name: name, color: nextCatColor(), limit: 0, subitems: [] });
    renderAll();
  });
});

$('#name-input').addEventListener('change', function () {
  state.profileName = this.value.trim().slice(0, 40) || 'Мой профиль';
  renderAll();
});

$('#color-green').addEventListener('click', function () {
  colorPickerModal(state.colors.green, function (hex2) {
    state.colors.green = hex2;
    renderAll();
  });
});
$('#color-red').addEventListener('click', function () {
  colorPickerModal(state.colors.red, function (hex2) {
    state.colors.red = hex2;
    renderAll();
  });
});

$('#btn-snap-now').addEventListener('click', function () {
  var payload = buildSnapPayload();
  var json = JSON.stringify(payload);
  var date = dateStr(new Date());
  var name = snapName(date);
  if (FS) {
    /* File создаётся в момент клика: navigator.share зовётся синхронно, пока жест «свежий» */
    var file = new File([json], name, { type: 'application/json' });
    snapFiles[name] = file;
    var shareP = null;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { shareP = navigator.share({ files: [file], title: 'Слепок бюджета' }); }
      catch (e) { shareP = Promise.reject(e); }
      shareP.catch(function () { /* ошибку покажем после сообщения о записи */ });
    }
    snapWrite(date, json)
      .then(function () {
        snapState = { hash: snapHash(payload) };
        saveSnapState();
        return snapRotate();
      })
      .then(function () { refreshSnapInfo(); })
      .then(function () {
        showSnapMsg('Слепок записан в папку на телефоне', false);
        if (!shareP) {
          showSnapMsg('Меню «Поделиться» недоступно на этом устройстве — отправьте файл из проводника: Documents/' + SNAP_DIR, true);
        } else {
          return shareP.then(null, showShareError);
        }
      }, function () { showSnapMsg('Не удалось записать слепок', true); });
  } else {
    var blob = new Blob([json], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    showSnapMsg('Слепок скачан файлом', false);
  }
});

$('#btn-snap-import').addEventListener('click', function () { $('#snap-file').click(); });
$('#snap-file').addEventListener('change', function () {
  var f = this.files && this.files[0];
  this.value = '';
  if (!f) return;
  var fr = new FileReader();
  fr.onload = function () { previewSnap(fr.result, f.name); };
  fr.onerror = function () { showSnapMsg('Не удалось прочитать файл', true); };
  fr.readAsText(f);
});

$('#btn-import-apply').addEventListener('click', function () {
  if (!pendingImport) return;
  applyImported(pendingImport);
  showSnapMsg('Данные заменены из слепка ✓', false);
  $('#import-preview').hidden = true;
  $('#btn-import-apply').hidden = true;
});

loadSnapState();
loadStoredState();
if (!state.cycleKey) state.cycleKey = cycleKeyFor(new Date());
renderAll();
goScreen('chart');

})();

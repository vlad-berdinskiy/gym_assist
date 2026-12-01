'use strict';
/*
 * Тренировки — Telegram Mini App без сервера.
 * Код лежит на статическом хостинге, данные каждого пользователя — в Telegram CloudStorage.
 * Если страница открыта не в Telegram, работает демо-режим с хранением в localStorage.
 */
(() => {
  // ───────────────────────── Telegram ─────────────────────────
  const tg = window.Telegram && window.Telegram.WebApp;
  const IN_TG = !!(tg && tg.initData);
  const ver = (v) => !!(tg && typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast(v));
  const HAS_CLOUD = IN_TG && ver('6.9') && !!tg.CloudStorage;
  if (IN_TG) document.documentElement.classList.add('tg');

  // ───────────────────────── Справочники ─────────────────────────
  const MUSCLES = {
    chest: 'Грудь', back: 'Спина', shoulders: 'Плечи', traps: 'Трапеции', biceps: 'Бицепс', triceps: 'Трицепс',
    quads: 'Квадрицепс', hams: 'Бицепс бедра', glutes: 'Ягодицы', adductors: 'Приводящие', calves: 'Икры',
    lowback: 'Поясница', core: 'Кор',
  };
  // Угадывание группы мышц по названию (для импорта и новых упражнений)
  const GUESS = [
    [/шраг/, 'traps', []],
    [/задн.*дельт|обратн.*бабочк/, 'shoulders', []],
    [/жим ногами|разгибани[яе] ног|салазк|присед/, 'quads', ['glutes']],
    [/сгибани[яе] ног/, 'hams', []],
    [/сведени[ея] ног|adductor/, 'adductors', []],
    [/разведени[ея] ног|abductor|ягодич|мостик/, 'glutes', []],
    [/икр|носк/, 'calves', []],
    [/разгибани[ея] спины|гиперэкст|extension machine/, 'lowback', []],
    [/пресс в тренаж|скручив|планк|жук|собака|crunch/, 'core', []],
    [/плеч|смит|мах|дельт/, 'shoulders', ['triceps']],
    [/бицепс|сгибани[яе] рук/, 'biceps', []],
    [/трицепс|разгибани[яе] (рук|на блоке)/, 'triceps', []],
    [/груд|chest|наклонн|бабочк|отжим/, 'chest', ['triceps', 'shoulders']],
    [/тяг|подтяг/, 'back', ['biceps']],
  ];
  function guessMuscle(name) {
    const n = String(name || '').toLowerCase();
    for (const [re, m, sec] of GUESS) if (re.test(n)) return { muscle: m, sec: m === 'shoulders' && !/жим|смит/.test(n) ? [] : sec };
    return { muscle: '', sec: [] };
  }

  // ───────────────────────── Программа по умолчанию ─────────────────────────
  const yt = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q + ' техника');
  const W = (name, weight, o = {}) => ({ name, type: 'weight', weight, step: 2.5, sets: 3, min: 10, max: 15, warm: '', note: '', video: yt(name), muscle: '', sec: [], rest: 0, setup: '', ...o });
  const T = (name, min, max, o = {}) => ({ name, type: 'time', weight: null, step: 0, sets: 3, min, max, warm: '', note: '', video: yt(name), muscle: 'core', sec: [], rest: 60, setup: '', ...o });
  const DEFAULT_PROGRAM = {
    v: 2,
    order: ['A', 'B', 'C'],
    startNext: 'B',
    exercises: {
      a_lp_narrow: W('Жим ногами (узкая постановка)', 140, { step: 5, warm: '100×10', muscle: 'quads', sec: ['glutes'], rest: 180, note: 'Опускай платформу, только пока крестец прижат к спинке. Выдох на усилии', video: yt('жим ногами') }),
      a_adductor: W('Сведение ног', 44, { muscle: 'adductors', rest: 90, video: yt('сведение ног в тренажере') }),
      chest: W('Жим от груди (chest press)', 30, { warm: '20×10', muscle: 'chest', sec: ['triceps', 'shoulders'], rest: 150, video: yt('жим от груди в тренажере') }),
      a_latpull: W('Тяга верхнего блока широким хватом', 36, { warm: '25×10', muscle: 'back', sec: ['biceps'], rest: 120, note: 'К верху груди, без раскачки корпусом' }),
      a_lateral: W('Махи в стороны в тренажёре', 27, { min: 12, muscle: 'shoulders', rest: 90, note: 'Ось тренажёра на уровне плеча, поднимать локтями. Вес примерный' }),
      a_calf: W('Подъёмы на икры сидя', 46, { muscle: 'calves', rest: 90, note: 'Пауза 1 с в нижней точке' }),
      a_plank: T('Планка', 30, 50, { note: 'Дышать ровно', video: yt('планка') }),
      b_legcurl: W('Сгибания ног сидя', 35, { muscle: 'hams', rest: 90, note: 'Вес примерный — новая точка отсчёта' }),
      b_row: W('Тяга сидя с упором в грудь', 33, { warm: '25×10', muscle: 'back', sec: ['biceps'], rest: 120, note: 'Сводить лопатки в конце движения' }),
      b_triceps: W('Разгибания на блоке (трицепс)', 27, { muscle: 'triceps', rest: 90, note: 'Локти прижаты к корпусу' }),
      b_biceps: W('Сгибания на бицепс', 27, { muscle: 'biceps', rest: 90, note: 'Без раскачки корпусом' }),
      b_reardelt: W('Задняя дельта (обратная бабочка)', 20, { min: 12, muscle: 'shoulders', rest: 90, note: 'Вес примерный' }),
      b_deadbug: { ...T('Мёртвый жук', 8, 10, { note: 'Повторы на каждую сторону, поясница прижата к полу', video: yt('упражнение мертвый жук') }), type: 'bw' },
      b_birddog: T('Птица-собака', 30, 40, { note: 'Дышать ровно', video: yt('упражнение птица собака') }),
      c_lp_wide: W('Жим ногами (широкая постановка)', 150, { step: 5, warm: '100×10', muscle: 'quads', sec: ['glutes'], rest: 180, note: 'Крестец прижат к спинке. Выдох на усилии', video: yt('жим ногами широкая постановка') }),
      c_legext: W('Разгибания ног', 46, { muscle: 'quads', rest: 90 }),
      c_row: W('Тяга горизонтального блока', 34, { warm: '25×10', muscle: 'back', sec: ['biceps'], rest: 120 }),
      c_smith: W('Жим в Смите сидя', 26, { muscle: 'shoulders', sec: ['triceps'], rest: 150, note: 'Только сидя со спинкой. Выдох на усилии' }),
      c_abductor: W('Разведение ног', 45, { muscle: 'glutes', rest: 90, video: yt('разведение ног в тренажере') }),
      c_backext: W('Разгибание спины в тренажёре', 45, { muscle: 'lowback', rest: 120, note: 'Неполная амплитуда, без глубокого наклона вперёд' }),
      c_sideplank: T('Боковая планка', 30, 40, { note: 'Секунды на каждую сторону', video: yt('боковая планка') }),
    },
    workouts: {
      A: ['a_lp_narrow', 'a_adductor', 'chest', 'a_latpull', 'a_lateral', 'a_calf', 'a_plank'],
      B: ['b_legcurl', 'chest', 'b_row', 'b_triceps', 'b_biceps', 'b_reardelt', 'b_deadbug', 'b_birddog'],
      C: ['c_lp_wide', 'c_legext', 'c_row', 'c_smith', 'c_abductor', 'c_backext', 'c_sideplank'],
    },
  };
  const DEFAULT_SETTINGS = {
    rest: 120, breakDays: 14, breakPct: 10, weekGoal: 2, sound: true,
    deloadPct: 20, deloadFrom: '', deloadUntil: '', lastDeload: '', deloadSnooze: '',
  };

  const SETTING_RANGE = { rest: [0, 1800], weekGoal: [1, 7], deloadPct: [0, 90], breakDays: [1, 365], breakPct: [0, 90] };

  // ───────────────────────── Утилиты ─────────────────────────
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const parseJSON = (s) => { if (!s) return null; try { return JSON.parse(s); } catch { return null; } };
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => ymd(new Date());
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const fmtDate = (s) => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
  const fmtShort = (s) => { const [, m, d] = s.split('-'); return `${d}.${m}`; };
  const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
  const num = (v) => { if (v === '' || v == null) return null; const n = Number(String(v).trim().replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
  const round2 = (n) => Math.round(n * 100) / 100;
  const roundTo = (v, step) => { const s = step > 0 ? step : 1; return round2(Math.round(v / s) * s); };
  const fmtNum = (n) => (n == null ? '' : String(round2(n)).replace('.', ','));
  const fmtBig = (n) => Math.round(n).toLocaleString('ru-RU');
  const newId = (p = 's') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const trimNulls = (arr) => { const a = arr.slice(); while (a.length && a[a.length - 1] == null) a.pop(); return a; };
  const hasReps = (r) => Array.isArray(r) && r.some((n) => n != null);
  const repCount = (r) => (r || []).filter((n) => n != null).length;
  const sum = (a) => a.reduce((x, n) => x + (n || 0), 0);
  const isWeekKey = (k) => /^log_\d{4}_w\d{2}$/.test(k);
  function weekKey(s) {
    const d = parseYmd(s);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y = t.getUTCFullYear();
    const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
    return `log_${y}_w${pad(w)}`;
  }
  const weekId = (s) => weekKey(s).slice(4);
  const mondayOf = (s) => { const d = parseYmd(s); const day = d.getDay() || 7; d.setDate(d.getDate() - day + 1); return ymd(d); };

  // ───────────────────────── Хранилище ─────────────────────────
  // Логические ключи: program, settings, log_YYYY_wWW. Значения длиннее CHUNK
  // в облаке режутся на части key__<gen>_0, key__<gen>_1… а в самом key лежит "@@chunks:N:<gen>".
  // Каждая запись использует новое поколение <gen>, поэтому оборванная запись не портит прежние данные.
  const CHUNK = 3500;
  const DP = 'gymapp_d_'; // кэш данных в localStorage
  const MP = 'gymapp_m_'; // служебное: черновик, очередь отправки
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* переполнение — игнор */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
    keys: (p) => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(p)) out.push(k.slice(p.length)); } } catch { /* */ } return out; },
  };

  function cloud(method, ...args) {
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; reject(new Error('timeout')); } }, 10000);
      try {
        tg.CloudStorage[method](...args, (err, res) => {
          if (done) return;
          done = true; clearTimeout(timer);
          if (err) reject(new Error(String(err))); else resolve(res);
        });
      } catch (e) { if (!done) { done = true; clearTimeout(timer); reject(e); } }
    });
  }

  const Store = {
    mode: HAS_CLOUD ? 'cloud' : 'local',
    online: true,
    chunks: {},
    queue: Promise.resolve(),

    pending() { return parseJSON(ls.get(MP + 'pending')) || []; },
    setPending(list) { ls.set(MP + 'pending', JSON.stringify([...new Set(list)])); },
    fromCache() { const o = {}; for (const k of ls.keys(DP)) o[k] = ls.get(DP + k); return o; },

    async loadAll() {
      if (this.mode !== 'cloud') return this.fromCache();
      try {
        const keys = await cloud('getKeys');
        const raw = {};
        for (let i = 0; i < keys.length; i += 20) Object.assign(raw, await cloud('getItems', keys.slice(i, i + 20)));
        const data = {};
        for (const k of keys) {
          if (k.includes('__')) continue;
          const v = raw[k];
          if (typeof v === 'string' && v.startsWith('@@chunks:')) {
            const [nStr, gen] = v.slice(9).split(':');
            const n = parseInt(nStr, 10) || 0;
            const names = Array.from({ length: n }, (_, i) => (gen ? `${k}__${gen}_${i}` : `${k}__${i}`));
            let s = '';
            for (const nm of names) {
              if (typeof raw[nm] !== 'string') throw new Error('missing chunk ' + nm);
              s += raw[nm];
            }
            this.chunks[k] = names;
            data[k] = s;
          } else data[k] = v;
        }
        const pend = this.pending();
        for (const k of pend) { const v = ls.get(DP + k); if (v == null) delete data[k]; else data[k] = v; }
        for (const k of ls.keys(DP)) if (!(k in data)) ls.del(DP + k);
        for (const [k, v] of Object.entries(data)) ls.set(DP + k, v);
        this.online = true;
        if (pend.length) this.flush();
        return data;
      } catch (e) {
        console.warn('CloudStorage недоступно, работаю из кэша', e);
        this.online = false;
        return this.fromCache();
      }
    },

    async writeCloud(key, value) {
      const prev = this.chunks[key] || [];
      if (value.length <= CHUNK) {
        await cloud('setItem', key, value);
        this.chunks[key] = [];
        for (const nm of prev) await cloud('removeItem', nm);
      } else {
        const n = Math.ceil(value.length / CHUNK);
        const gen = Date.now().toString(36);
        const names = Array.from({ length: n }, (_, i) => `${key}__${gen}_${i}`);
        for (let i = 0; i < n; i++) await cloud('setItem', names[i], value.slice(i * CHUNK, (i + 1) * CHUNK));
        await cloud('setItem', key, `@@chunks:${n}:${gen}`);
        this.chunks[key] = names;
        for (const nm of prev) await cloud('removeItem', nm);
      }
    },
    async removeCloud(key) {
      const prev = this.chunks[key] || [];
      await cloud('removeItem', key);
      this.chunks[key] = [];
      for (const nm of prev) await cloud('removeItem', nm);
    },

    sync(key) {
      if (this.mode !== 'cloud') return Promise.resolve();
      this.queue = this.queue.then(async () => {
        try {
          const v = ls.get(DP + key);
          if (v == null) await this.removeCloud(key); else await this.writeCloud(key, v);
          this.setPending(this.pending().filter((k) => k !== key));
          if (!this.online) { this.online = true; renderBanner(); this.flush(); }
        } catch (e) {
          console.warn('Не удалось сохранить в облако', key, e);
          if (this.online) { this.online = false; renderBanner(); }
        }
      });
      return this.queue;
    },
    flush() { for (const k of this.pending()) this.sync(k); return this.queue; },
    set(key, value) {
      ls.set(DP + key, value);
      if (this.mode === 'cloud') { this.setPending([...this.pending(), key]); return this.sync(key); }
      return Promise.resolve();
    },
    remove(key) {
      ls.del(DP + key);
      if (this.mode === 'cloud') { this.setPending([...this.pending(), key]); return this.sync(key); }
      return Promise.resolve();
    },
  };

  // ───────────────────────── Состояние ─────────────────────────
  const S = { program: null, settings: null, weeks: {}, body: [], openEx: {}, bodyOpen: false, draft: null, tab: 'today', timer: null, chartMode: 'weight', logLimit: 30, homeStatus: null };
  const P = () => S.program;
  let _sessions = null, _records = null;
  const touchData = () => { _sessions = null; _records = null; };

  function sessions() {
    if (_sessions) return _sessions;
    const all = [];
    for (const arr of Object.values(S.weeks)) all.push(...arr);
    _sessions = all.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || 0) - (b.t || 0)));
    return _sessions;
  }
  function historyFor(exId, ctx = {}) {
    const out = [];
    for (const s of sessions()) {
      if (ctx.excludeId && s.id === ctx.excludeId) continue;
      if (ctx.before && s.d > ctx.before) continue;
      if (ctx.noDeload && s.dl) continue;
      for (const en of s.e) if (en.x === exId && hasReps(en.r)) out.push({ ...en, d: s.d, w: s.w, sid: s.id, dl: !!s.dl });
    }
    return out;
  }
  function lastSessionBefore(date, excludeId) {
    let last = null;
    for (const s of sessions()) if (s.d < date && s.id !== excludeId) last = s;
    return last;
  }
  function workoutsOf(exId) { return P().order.filter((w) => (P().workouts[w] || []).includes(exId)); }
  function nextWorkout() {
    const ss = sessions(); const order = P().order;
    if (!ss.length) return order.includes(P().startNext) ? P().startNext : order[0];
    const i = order.indexOf(ss[ss.length - 1].w);
    return order[(i + 1) % order.length] || order[0];
  }
  // Рабочий вес записи: для пирамиды — средний вес подходов с повторами
  const effWt = (en) => {
    if (!en) return null;
    if (Array.isArray(en.ws)) {
      const v = en.r.map((n, i) => (n != null ? (en.ws[i] ?? en.wt) : null)).filter((x) => x != null);
      return v.length ? round2(sum(v) / v.length) : en.wt ?? null;
    }
    return en.wt ?? null;
  };
  // Оценка 1ПМ по формуле Эпли (вес × (1 + повторы/30)), лучший подход записи
  const round1 = (n) => Math.round(n * 10) / 10;
  const e1rm = (en) => {
    if (!en || !en.r) return null;
    let best = null;
    en.r.forEach((n, i) => {
      const w = Array.isArray(en.ws) ? (en.ws[i] ?? en.wt) : en.wt;
      if (n == null || n <= 0 || w == null || w <= 0) return;
      const v = w * (1 + n / 30);
      if (best == null || v > best) best = v;
    });
    return best == null ? null : round1(best);
  };
  const tonnage = (en) => {
    if (!en || !en.r) return 0;
    if (Array.isArray(en.ws)) return en.r.reduce((a, n, i) => a + (n || 0) * (en.ws[i] ?? en.wt ?? 0), 0);
    return en.wt != null ? en.wt * sum(en.r) : 0;
  };

  // ───────────────────────── Рекорды ─────────────────────────
  function records() {
    if (_records) return _records;
    const best = {}; const marks = new Map();
    for (const s of sessions()) {
      for (const en of s.e) {
        if (!hasReps(en.r)) continue;
        const ex = P().exercises[en.x];
        const isW = ex ? ex.type === 'weight' : en.wt != null;
        const b = best[en.x];
        const got = [];
        if (isW) {
          const wt = en.wt ?? 0, ton = tonnage(en);
          if (b && wt > b.wt) got.push('вес');
          if (b && ton > b.ton) got.push('тоннаж');
          if (!b) best[en.x] = { wt, wtD: s.d, ton, tonD: s.d };
          else { if (wt > b.wt) { b.wt = wt; b.wtD = s.d; } if (ton > b.ton) { b.ton = ton; b.tonD = s.d; } }
        } else {
          const tot = sum(en.r);
          if (b && tot > b.tot) got.push('сумма');
          if (!b) best[en.x] = { tot, totD: s.d }; else if (tot > b.tot) { b.tot = tot; b.totD = s.d; }
        }
        if (got.length) marks.set(s.id + '|' + en.x, got);
      }
    }
    _records = { best, marks };
    return _records;
  }

  // ───────────────────────── Регулярность ─────────────────────────
  function weekStats(ref) {
    const counts = {};
    for (const s of sessions()) if (s.d <= ref) counts[weekId(s.d)] = (counts[weekId(s.d)] || 0) + 1;
    const goal = Math.max(1, Number(S.settings.weekGoal) || 2);
    const thisCount = counts[weekId(ref)] || 0;
    let d = thisCount >= goal ? ref : addDays(ref, -7);
    let streak = 0;
    for (let i = 0; i < 520; i++) { if ((counts[weekId(d)] || 0) >= goal) { streak++; d = addDays(d, -7); } else break; }
    const last = lastSessionBefore(addDays(ref, 1));
    return { goal, thisCount, streak, daysSince: last ? daysBetween(last.d, ref) : null };
  }

  // ───────────────────────── Разгрузка ─────────────────────────
  const deloadActive = (date) => !!(S.settings.deloadUntil && date >= (S.settings.deloadFrom || '0000') && date <= S.settings.deloadUntil);
  function cycleStart() {
    const ss = sessions().filter((s) => !s.dl);
    let start = null;
    for (let i = 0; i < ss.length; i++) if (i === 0 || daysBetween(ss[i - 1].d, ss[i].d) > S.settings.breakDays) start = ss[i].d;
    if (S.settings.lastDeload && (!start || S.settings.lastDeload > start)) start = S.settings.lastDeload;
    return start;
  }
  function stalledExercises(date) {
    const out = []; const from = addDays(date, -35);
    const ids = new Set(); for (const w of P().order) for (const id of P().workouts[w] || []) ids.add(id);
    for (const id of ids) {
      const ex = P().exercises[id]; if (!ex || ex.type !== 'weight') continue;
      const h = historyFor(id, { noDeload: true, before: date }).filter((e) => effWt(e) != null && e.d >= from);
      if (h.length < 3) continue;
      const a = h[h.length - 3], b = h[h.length - 1];
      const wa = effWt(a), wb = effWt(b);
      const progressed = wb > wa || (wb === wa && sum(b.r) > sum(a.r));
      if (!progressed) out.push(id);
    }
    return out;
  }
  function deloadSuggestion(date) {
    if (deloadActive(date)) return null;
    if (S.settings.deloadSnooze && date <= S.settings.deloadSnooze) return null;
    const start = cycleStart(); if (!start) return null;
    const weeks = Math.floor(daysBetween(start, date) / 7);
    if (weeks < 6) return null;
    const stalled = stalledExercises(date);
    if (stalled.length < 3) return null;
    return { weeks, stalled };
  }
  const setsFor = (ex, date) => (deloadActive(date) ? Math.max(1, (ex.sets || 3) - 1) : (ex.sets || 3));

  // ───────────────────────── Рекомендации ─────────────────────────
  // Двойная прогрессия: все рабочие подходы на верхней границе → +шаг.
  // Две тренировки подряд с подходом ниже нижней границы на том же весе → −шаг.
  // Перерыв больше breakDays → вес −breakPct %. Разгрузочная неделя → вес −deloadPct %, на подход меньше.
  function baseRecommend(exId, ctx) {
    const ex = P().exercises[exId];
    const hist = historyFor(exId, { ...ctx, noDeload: true });
    const last = hist[hist.length - 1] || null;
    if (!ex || ex.type !== 'weight') return { kind: 'none', weight: null, last };
    if (!last || last.wt == null) return { kind: 'start', weight: ex.weight, last, text: 'Стартовый вес из программы' };
    const sets = ex.sets || 3;
    const pyr = Array.isArray(last.ws);
    const lastW = pyr ? roundTo(effWt(last), ex.step) : last.wt;
    const date = ctx.before || todayStr();
    const prevSession = lastSessionBefore(date, ctx.excludeId);
    const gap = prevSession ? daysBetween(prevSession.d, date) : 0;
    if (gap > S.settings.breakDays) {
      const w = Math.max(ex.step || 1, roundTo(lastW * (1 - S.settings.breakPct / 100), ex.step));
      return { kind: 'break', weight: w, last, gap, text: `Перерыв ${gap} дн.: вес −${S.settings.breakPct}%` };
    }
    const reps = last.r.slice(0, sets);
    const full = reps.length >= sets && reps.every((n) => n != null && n >= ex.max);
    if (full) return { kind: 'up', weight: round2(lastW + ex.step), last, text: `Все подходы по ${ex.max}: +${fmtNum(ex.step)} кг` };
    const prev = hist[hist.length - 2];
    const low = (h) => h && !h.ws && h.r.some((n) => n != null && n < ex.min);
    if (pyr) return { kind: 'keep', weight: lastW, last, text: `Пирамида: средний вес ${fmtNum(lastW)} кг, добирай до ${ex.max} в каждом подходе` };
    if (prev && prev.wt === last.wt && low(last) && low(prev)) {
      return { kind: 'down', weight: Math.max(ex.step || 1, round2(last.wt - ex.step)), last, text: `Дважды меньше ${ex.min} повторов: −${fmtNum(ex.step)} кг` };
    }
    return { kind: 'keep', weight: last.wt, last, text: `Тот же вес, добирай до ${ex.max} в каждом подходе` };
  }
  function recommend(exId, ctx = {}) {
    const rc = baseRecommend(exId, ctx);
    const realLast = historyFor(exId, ctx).pop() || rc.last; // для «прошлый раз» показываем и разгрузку
    rc.last = realLast;
    const ex = P().exercises[exId];
    // Форма пирамиды: отклонения весов подходов от рабочего веса прошлой тренировки
    const lastND = historyFor(exId, { ...ctx, noDeload: true }).pop();
    if (ex && lastND && Array.isArray(lastND.ws)) {
      const base = roundTo(effWt(lastND), ex.step);
      rc.shape = lastND.r.map((n, i) => round2((lastND.ws[i] ?? lastND.wt ?? base) - base));
    }
    const date = ctx.before || todayStr();
    if (ex && deloadActive(date) && rc.weight != null) {
      return { ...rc, kind: 'deload', weight: Math.max(ex.step || 1, roundTo(rc.weight * (1 - S.settings.deloadPct / 100), ex.step)), text: `Разгрузка: вес −${S.settings.deloadPct}%, на подход меньше` };
    }
    return rc;
  }
  function chipHtml(rc, ex) {
    if (!rc || !ex) return '';
    if (rc.kind === 'up') return `<span class="chip up" title="${esc(rc.text)}">↑ +${fmtNum(ex.step)} кг</span>`;
    if (rc.kind === 'down') return `<span class="chip down" title="${esc(rc.text)}">↓ −${fmtNum(ex.step)} кг</span>`;
    if (rc.kind === 'break') return `<span class="chip break" title="${esc(rc.text)}">⏸ −${S.settings.breakPct}%</span>`;
    if (rc.kind === 'deload') return `<span class="chip break" title="${esc(rc.text)}">🪶 разгрузка</span>`;
    if (rc.kind === 'keep') return `<span class="chip" title="${esc(rc.text)}">→ тот же вес</span>`;
    if (rc.kind === 'start') return `<span class="chip">старт</span>`;
    return '';
  }

  // ───────────────────────── Форматирование ─────────────────────────
  const unitOf = (ex) => (ex && ex.type === 'time' ? ' с' : '');
  const scheme = (ex, n) => `${n || ex.sets || 3} × ${ex.min}–${ex.max}${ex.type === 'time' ? ' с' : ''}`;
  function entryStr(ex, en) {
    if (Array.isArray(en.ws)) return en.r.map((n, i) => `${fmtNum(en.ws[i] ?? en.wt)}×${n == null ? '–' : fmtNum(n)}`).join(' / ');
    const reps = (en.r || []).map((n) => (n == null ? '–' : fmtNum(n))).join(' / ');
    if (en.wt != null) return `${fmtNum(en.wt)} кг × ${reps}`;
    return reps + unitOf(ex);
  }
  const daysLabel = (n) => (n == null ? 'ещё не было' : n === 0 ? 'сегодня' : n === 1 ? 'вчера' : `${n} дн. назад`);

  // ───────────────────────── Диалоги, звук ─────────────────────────
  function haptic(kind) {
    if (!ver('6.1') || !tg.HapticFeedback) return;
    try { if (kind === 'light') tg.HapticFeedback.impactOccurred('light'); else tg.HapticFeedback.notificationOccurred(kind); } catch { /* */ }
  }
  function alertBox(msg) {
    return new Promise((res) => { if (ver('6.2')) tg.showAlert(msg, () => res()); else { window.alert(msg); res(); } });
  }
  function confirmBox(msg) {
    return new Promise((res) => { if (ver('6.2')) tg.showConfirm(msg, (ok) => res(!!ok)); else res(window.confirm(msg)); });
  }
  let toastTimer;
  function toast(msg, ms = 2200) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }
  function openLink(url) {
    if (!url) return;
    if (tg && typeof tg.openLink === 'function' && IN_TG) tg.openLink(url); else window.open(url, '_blank', 'noopener');
  }
  async function copyText(text, ta) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fallback */ }
    try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch { return false; }
  }
  let audio = null;
  function unlockAudio() {
    if (audio) return;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { audio = new AC(); if (audio.state === 'suspended') audio.resume(); } } catch { audio = null; }
  }
  function beep() {
    if (!S.settings.sound || !audio) return;
    try {
      const t0 = audio.currentTime;
      for (let i = 0; i < 3; i++) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        const t = t0 + i * 0.28;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.start(t); o.stop(t + 0.22);
      }
    } catch { /* */ }
  }

  let modalClose = null;
  function openModal(html, onClose) {
    const m = $('#modal'); m.querySelector('.sheet').innerHTML = html; m.hidden = false;
    modalClose = onClose || null;
    if (ver('6.1') && tg.BackButton) tg.BackButton.show();
  }
  function closeModal() {
    $('#modal').hidden = true;
    if (ver('6.1') && tg.BackButton) tg.BackButton.hide();
    const f = modalClose; modalClose = null; if (f) f();
  }

  // ───────────────────────── Сохранение ─────────────────────────
  const saveProgram = () => Store.set('program', JSON.stringify(S.program));
  const saveBody = () => Store.set('body', JSON.stringify(S.body));
  const cleanBody = (a) => (Array.isArray(a) ? a.filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.d || '') && Number.isFinite(x.kg) && x.kg > 0).map((x) => ({ d: x.d, kg: x.kg })).sort((p, q) => (p.d < q.d ? -1 : p.d > q.d ? 1 : 0)) : []);
  const saveSettings = () => Store.set('settings', JSON.stringify(S.settings));
  function saveWeek(k) {
    touchData();
    const arr = S.weeks[k];
    if (!arr || !arr.length) { delete S.weeks[k]; return Store.remove(k); }
    return Store.set(k, JSON.stringify(arr));
  }
  function saveDraft() {
    if (S.draft) ls.set(MP + 'draft', JSON.stringify(S.draft)); else ls.del(MP + 'draft');
    updateSaveButton();
  }
  const draftHasData = () => !!S.draft && Object.values(S.draft.e || {}).some((en) => hasReps(en.r));

  // ───────────────────────── Экран «Сегодня» ─────────────────────────
  function ensureDraft() {
    if (!S.draft || !S.draft.d || !(P().workouts[S.draft.w] || S.draft.id)) S.draft = { d: todayStr(), w: nextWorkout(), e: {} };
    if (!S.draft.e) S.draft.e = {};
    return S.draft;
  }
  const draftCtx = () => ({ before: S.draft.d, excludeId: S.draft.id });
  const draftIds = () => {
    const ids = [...(P().workouts[S.draft.w] || [])];
    for (const id of S.draft.extra || []) if (!ids.includes(id) && P().exercises[id]) ids.push(id);
    return ids;
  };
  const elapsedStr = () => (S.draft && S.draft.st ? `⏱ ${Math.max(0, Math.round((Date.now() - S.draft.st) / 60000))} мин` : '⏱ –');

  function renderToday() {
    const dr = ensureDraft();
    const nextW = nextWorkout();
    const ws = weekStats(dr.d);
    let h = `<div class="statsbar">
      <span title="Недель подряд с ${ws.goal}+ тренировками">🔥 ${ws.streak} нед. подряд</span>
      <span>неделя ${ws.thisCount}/${ws.goal}</span>
      <span class="${ws.daysSince != null && ws.daysSince > S.settings.breakDays ? 'warn' : ''}">прошлая: ${daysLabel(ws.daysSince)}</span>
      <span id="elapsed">${esc(elapsedStr())}</span>
    </div>
    <div class="today-head">
      <input type="date" id="d-date" value="${esc(dr.d)}">
      <div class="seg">${P().order.map((w) => `<button class="seg-btn wk-${esc(w)} ${w === dr.w ? 'on' : ''}" data-act="pick-w" data-w="${esc(w)}">${esc(w)}${w === nextW && !dr.id && w !== dr.w ? '<i>след.</i>' : ''}</button>`).join('')}</div>
    </div>`;
    if (dr.id) h += `<div class="banner"><span>Редактирование тренировки от ${fmtDate(dr.orig || dr.d)}</span><button class="btn small" data-act="cancel-edit">Отменить</button></div>`;
    if (deloadActive(dr.d)) {
      h += `<div class="banner warn"><span>🪶 Разгрузочная неделя до ${fmtShort(S.settings.deloadUntil)}: на подход меньше, вес −${S.settings.deloadPct}%.</span><button class="btn small" data-act="deload-stop">Завершить</button></div>`;
    } else {
      const sug = !dr.id && deloadSuggestion(dr.d);
      if (sug) {
        const names = sug.stalled.map((id) => P().exercises[id].name).slice(0, 4).join(', ');
        h += `<div class="banner warn col"><span>Застой в ${sug.stalled.length} упражнениях (${esc(names)}${sug.stalled.length > 4 ? '…' : ''}), а без разгрузки уже ${sug.weeks} нед. Предлагаю разгрузочную неделю: на подход меньше, вес −${S.settings.deloadPct}%.</span>
          <span class="btns"><button class="btn small primary" data-act="deload-start">Начать</button><button class="btn small" data-act="deload-snooze">Не сейчас</button></span></div>`;
      }
    }
    const prev = lastSessionBefore(dr.d, dr.id);
    const gap = prev ? daysBetween(prev.d, dr.d) : 0;
    if (gap > S.settings.breakDays) h += `<div class="banner warn">Перерыв ${gap} дн. Веса снижены на ${S.settings.breakPct}% — первую тренировку сделай полегче.</div>`;
    const ids = draftIds();
    if (!ids.length) h += `<div class="empty">В тренировке ${esc(dr.w)} нет упражнений. Добавь их во вкладке «Программа».</div>`;
    for (const id of ids) h += cardHtml(id);
    $('#app').innerHTML = h;
  }

  // Предлагаемые веса по подходам: рабочий вес + форма пирамиды прошлого раза
  function sugWeights(rc, n) {
    if (!rc || rc.weight == null) return Array(n).fill(null);
    const sh = rc.shape && rc.shape.length ? rc.shape : null;
    return Array.from({ length: n }, (_, i) => (sh ? round2(rc.weight + sh[Math.min(i, sh.length - 1)]) : rc.weight));
  }
  const wAt = (en, i, sug) => {
    const v = en && en.ws ? en.ws[i] : null;
    if (v != null) return v;
    if (en && en.wt != null) return en.wt;
    return sug[i] ?? null;
  };
  function wtLabel(id) {
    const ex = P().exercises[id]; const en = S.draft.e[id] || {};
    const sets = setsFor(ex, S.draft.d); const sug = sugWeights(recommend(id, draftCtx()), sets);
    const u = [...new Set(Array.from({ length: sets }, (_, i) => wAt(en, i, sug)))];
    return u.length === 1 ? (u[0] == null ? '–' : fmtNum(u[0])) : 'разные';
  }
  function cardHtml(id) {
    const ex = P().exercises[id]; if (!ex) return '';
    const dr = S.draft; const en = dr.e[id] || {};
    const rc = recommend(id, draftCtx());
    const sets = setsFor(ex, dr.d);
    const sug = sugWeights(rc, sets);
    const last = rc.last;
    const isW = ex.type === 'weight';
    const rest = Number(ex.rest) || Number(S.settings.rest) || 0;
    let h = `<div class="card" data-ex="${esc(id)}">
      <div class="card-top"><div class="ex-name">${esc(ex.name)}</div><div class="nowrap">${chipHtml(rc, ex)}${ex.setup ? '' : ' <button class="icon" data-act="setup" aria-label="Настройки тренажёра">⚙️</button>'}</div></div>
      <div class="meta">${esc(scheme(ex, sets))}${ex.warm ? ' · разминка ' + esc(ex.warm) : ''}${rest ? ` · отдых ${Math.floor(rest / 60)}:${pad(rest % 60)}` : ''}</div>`;
    if (last) h += `<div class="meta">Прошлый раз ${fmtShort(last.d)}: ${esc(entryStr(ex, last))}${last.dl ? ' (разгрузка)' : ''}</div>`;
    if (ex.setup) h += `<button class="setup" data-act="setup">⚙️ ${esc(ex.setup)}</button>`;
    if (isW) {
      h += `<div class="row"><span class="lbl">Все подходы, кг</span><div class="stepper">
        <button data-act="wt-minus" aria-label="меньше">−</button>
        <span class="wtshow">${esc(wtLabel(id))}</span>
        <button data-act="wt-plus" aria-label="больше">+</button></div></div>`;
    }
    if (ex.warm) h += `<label class="warm"><input type="checkbox" class="wu" ${en.wu ? 'checked' : ''}> Разминка ${esc(ex.warm)} сделана</label>`;
    if (isW) {
      h += `<div class="setrows">`;
      for (let i = 0; i < sets; i++) {
        const v = en.r && en.r[i] != null ? en.r[i] : '';
        const w = wAt(en, i, sug);
        h += `<div class="setrow"><b>${i + 1}</b><input class="sw" data-i="${i}" inputmode="decimal" aria-label="вес, подход ${i + 1}" value="${esc(fmtNum(w))}"><i>×</i><input class="rep ${repClass(ex, v)}" data-i="${i}" inputmode="numeric" aria-label="повторы, подход ${i + 1}" placeholder="${ex.min}–${ex.max}" value="${esc(v === '' ? '' : fmtNum(v))}"></div>`;
      }
      h += `</div>`;
    } else {
      h += `<div class="sets" style="--n:${Math.min(sets, 5)}">`;
      for (let i = 0; i < sets; i++) {
        const v = en.r && en.r[i] != null ? en.r[i] : '';
        h += `<div><label>${ex.type === 'time' ? 'сек' : 'подход'} ${i + 1}</label><input class="rep ${repClass(ex, v)}" data-i="${i}" inputmode="numeric" placeholder="${ex.min}–${ex.max}" value="${esc(v === '' ? '' : fmtNum(v))}"></div>`;
      }
      h += `</div>`;
    }
    h += `<div class="card-foot">`;
    if (last && hasReps(last.r) && !hasReps(en.r)) h += `<button class="link" data-act="repeat">↺ Как в прошлый раз</button>`;
    if (ex.video) h += `<button class="link" data-act="video">▶ Техника</button>`;
    if (ex.note) h += `<span class="note">${esc(ex.note)}</span>`;
    h += `</div></div>`;
    return h;
  }
  function refreshCard(card) { const id = card.dataset.ex; card.outerHTML = cardHtml(id); }
  function repClass(ex, v) {
    const n = num(v); if (n == null) return '';
    if (n >= ex.max) return 'hit';
    if (n < ex.min) return 'low';
    return '';
  }
  function entryFor(id) {
    const dr = S.draft;
    if (!dr.e[id]) dr.e[id] = { r: [] };
    return dr.e[id];
  }

  async function saveSession() {
    const dr = S.draft; if (!dr) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dr.d || '')) { await alertBox('Укажи дату тренировки'); return; }
    const ctx = draftCtx();
    const e = [];
    for (const id of draftIds()) {
      const en = dr.e[id]; const ex = P().exercises[id];
      if (!en || !ex || !hasReps(en.r)) continue;
      const item = { x: id, r: trimNulls(en.r.slice(0, Math.max(setsFor(ex, dr.d), en.r.length))) };
      if (ex.type === 'weight') {
        const sug = sugWeights(recommend(id, ctx), Math.max(setsFor(ex, dr.d), item.r.length));
        const ws = item.r.map((n, i) => (n == null ? null : wAt(en, i, sug)));
        const uniq = [...new Set(ws.filter((x) => x != null))];
        if (uniq.length <= 1) item.wt = uniq.length ? uniq[0] : null;
        else { item.ws = ws; item.wt = Math.max(...uniq); }
      }
      if (en.wu) { const wu = typeof en.wu === 'string' ? en.wu : ex.warm; if (wu) item.wu = wu; }
      e.push(item);
    }
    if (!e.length) { await alertBox('Введи хотя бы один подход'); return; }
    const sess = { id: dr.id || newId(), d: dr.d, w: dr.w, e, t: Date.now() };
    if (deloadActive(dr.d)) sess.dl = true;
    if (dr.id) { if (dr.du) sess.du = dr.du; }
    else if (dr.st) { const du = Math.round((Date.now() - dr.st) / 60000); if (du >= 1 && du <= 240) sess.du = du; }
    const touched = new Set();
    if (dr.id) {
      for (const [k, arr] of Object.entries(S.weeks)) {
        const i = arr.findIndex((s) => s.id === dr.id);
        if (i >= 0) { sess.t = arr[i].t || sess.t; arr.splice(i, 1); touched.add(k); }
      }
    }
    const wk = weekKey(sess.d);
    (S.weeks[wk] = S.weeks[wk] || []).push(sess); touched.add(wk);
    const wasEdit = !!dr.id;
    S.draft = null; saveDraft(); stopTimer();
    await Promise.all([...touched].map(saveWeek));
    const prs = [];
    const marks = records().marks;
    for (const en of sess.e) { const m = marks.get(sess.id + '|' + en.x); if (m) prs.push(`${P().exercises[en.x].name} (${m.join(', ')})`); }
    haptic('success');
    if (prs.length) toast('🏆 Рекорд: ' + prs.join('; '), 4500);
    else toast(wasEdit ? 'Изменения сохранены' : 'Тренировка сохранена');
    setTab('log');
  }

  // ───────────────────────── Таймер отдыха ─────────────────────────
  function startTimer(secs) {
    stopTimer();
    secs = Number(secs) || 0; if (secs <= 0) return;
    const end = Date.now() + secs * 1000;
    const el = $('#timer'); el.hidden = false; el.classList.remove('done');
    document.body.classList.add('has-timer');
    const tick = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      if (left > 0) {
        el.innerHTML = `<span>Отдых ${Math.floor(left / 60)}:${pad(left % 60)}</span><span><button data-act="timer-add">+30 с</button><button data-act="timer-stop">Стоп</button></span>`;
      } else {
        clearInterval(S.timer); S.timer = null;
        el.classList.add('done');
        el.innerHTML = `<span>Пора: следующий подход</span><button data-act="timer-stop">OK</button>`;
        haptic('success'); beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch { /* */ }
        setTimeout(() => { if (!S.timer) hideTimer(); }, 6000);
      }
    };
    S.timerEnd = end;
    tick(); S.timer = setInterval(() => { if (S.timerEnd !== end) return; tick(); }, 500);
    S.timerTick = tick;
  }
  function stopTimer() { if (S.timer) clearInterval(S.timer); S.timer = null; S.timerEnd = null; hideTimer(); }
  function hideTimer() { $('#timer').hidden = true; document.body.classList.remove('has-timer'); }

  // ───────────────────────── Журнал ─────────────────────────
  function renderLog() {
    const all = sessions().slice().reverse();
    const ss = all.slice(0, S.logLimit);
    const marks = records().marks;
    let h = `<div class="toolbar"><button class="btn small" data-act="export">Экспорт в таблицу</button><button class="btn small" data-act="import">Импорт</button></div>`;
    if (!all.length) h += `<div class="empty">Пока пусто. Сохрани первую тренировку на вкладке «Сегодня» или импортируй журнал из таблицы.</div>`;
    for (const s of ss) {
      const wd = WD[parseYmd(s.d).getDay()];
      const ton = s.e.reduce((a, en) => a + tonnage(en), 0);
      const info = [s.du ? `⏱ ${s.du} мин` : '', ton ? `тоннаж ${fmtBig(ton)} кг` : '', s.dl ? '🪶 разгрузка' : ''].filter(Boolean).join(' · ');
      h += `<div class="card"><div class="card-top"><div><b>${wd}, ${fmtDate(s.d)}</b> <span class="badge wk-${esc(s.w)}">${esc(s.w)}</span>${info ? `<div class="meta">${info}</div>` : ''}</div>
        <div class="nowrap"><button class="icon" data-act="edit" data-id="${esc(s.id)}" aria-label="Изменить">✏️</button><button class="icon" data-act="del" data-id="${esc(s.id)}" aria-label="Удалить">🗑️</button></div></div>`;
      for (const en of s.e) {
        const ex = P().exercises[en.x];
        const pr = marks.get(s.id + '|' + en.x);
        h += `<div class="logline"><span>${pr ? `<span class="pr" title="Рекорд: ${esc(pr.join(', '))}">🏆</span> ` : ''}${esc(ex ? ex.name : en.x)}${en.wu ? ` <small>· разм. ${esc(en.wu)}</small>` : ''}</span><b>${esc(entryStr(ex, en))}</b></div>`;
      }
      h += `</div>`;
    }
    if (all.length > ss.length) h += `<button class="btn wide" data-act="more-log">Показать ещё (${all.length - ss.length})</button>`;
    $('#app').innerHTML = h;
  }
  function findSession(id) { for (const [k, arr] of Object.entries(S.weeks)) { const s = arr.find((x) => x.id === id); if (s) return { s, k }; } return null; }
  async function editSession(id) {
    const f = findSession(id); if (!f) return;
    if (draftHasData() && !S.draft.id && !(await confirmBox('Несохранённая тренировка на вкладке «Сегодня» будет заменена. Продолжить?'))) return;
    const s = f.s; const e = {};
    for (const en of s.e) { e[en.x] = { wt: en.wt, r: (en.r || []).slice(), wu: en.wu || false, ws: en.ws ? en.ws.slice() : en.wt != null ? (en.r || []).map(() => en.wt) : undefined }; }
    const inW = P().workouts[s.w] || [];
    S.draft = { id: s.id, orig: s.d, d: s.d, w: s.w, e, du: s.du, extra: s.e.map((en) => en.x).filter((x) => !inW.includes(x)) };
    saveDraft(); setTab('today');
  }
  async function deleteSession(id) {
    const f = findSession(id); if (!f) return;
    if (!(await confirmBox(`Удалить тренировку ${f.s.w} от ${fmtDate(f.s.d)}?`))) return;
    S.weeks[f.k] = S.weeks[f.k].filter((x) => x.id !== id);
    await saveWeek(f.k); toast('Удалено'); render();
  }

  // ───────────────────────── Экспорт / импорт ─────────────────────────
  function exportText() {
    const ss = sessions();
    let maxSets = 3; for (const s of ss) for (const en of s.e) maxSets = Math.max(maxSets, (en.r || []).length);
    const head = ['Дата', 'Тренировка', 'Упражнение', 'Разминка', 'Вес, кг'];
    for (let i = 1; i <= maxSets; i++) head.push('Подход ' + i);
    const lines = [head.join('\t')];
    for (const s of ss) for (const en of s.e) {
      const ex = P().exercises[en.x];
      const pyr = Array.isArray(en.ws);
      const row = [fmtDate(s.d), s.w, ex ? ex.name : en.x, en.wu || '', !pyr && en.wt != null ? fmtNum(en.wt) : ''];
      for (let i = 0; i < maxSets; i++) {
        const r = en.r && en.r[i] != null ? fmtNum(en.r[i]) : '';
        row.push(pyr && r !== '' ? `${fmtNum(en.ws[i] ?? en.wt)}×${r}` : r);
      }
      lines.push(row.join('\t'));
    }
    return lines.join('\n');
  }
  function openExport() {
    const text = exportText();
    openModal(`<h3>Экспорт журнала</h3>
      <p class="hint">Скопируй и вставь в Google Таблицы или Excel: столбцы разойдутся по ячейкам сами.</p>
      <textarea readonly id="exp-text">${esc(text)}</textarea>
      <div class="actions"><button class="btn primary" data-act="copy-export">Копировать</button><button class="btn" data-act="close">Закрыть</button></div>`);
  }
  function parseDate(s) {
    s = String(s || '').trim();
    let m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
    if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    return null;
  }
  const SET_RE = /^(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)$/i;
  const normName = (s) => String(s || '').toLowerCase().replace(/[«»"']/g, '').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  function importText(text) {
    const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return { added: 0, skipped: 0, newEx: 0, touched: [] };
    const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
    const names = {}; for (const [id, ex] of Object.entries(P().exercises)) names[normName(ex.name)] = id;
    let added = 0, skipped = 0, newEx = 0; const touched = new Set();
    const index = {}; // d|w -> session
    for (const arr of Object.values(S.weeks)) for (const s of arr) index[s.d + '|' + s.w] = s;
    for (const line of lines) {
      const c = line.split(sep).map((x) => x.trim().replace(/^"(.*)"$/, '$1'));
      if (/^дата$/i.test(c[0])) continue;
      const d = parseDate(c[0]); const name = c[2];
      if (!d || !name) { skipped++; continue; }
      const w = (c[1] || '').trim() || '—';
      const wt = num(c[4]);
      const r = [], ws = []; let pyr = false;
      for (let i = 5; i < 30 && i < c.length; i++) {
        const v = c[i];
        if (v === '') { r.push(null); ws.push(null); continue; }
        const m = v.match(SET_RE);
        if (m) { pyr = true; ws.push(num(m[1])); r.push(num(m[2])); continue; }
        const n = num(v);
        if (n == null) break; // дальше заметки
        r.push(n); ws.push(wt);
      }
      if (!hasReps(r)) { skipped++; continue; }
      let id = names[normName(name)];
      if (!id) {
        id = newId('x');
        const g = guessMuscle(name);
        const isTime = wt == null && !pyr && /планк|удержан|статик|стойк/.test(normName(name));
        P().exercises[id] = { name, type: isTime ? 'time' : wt != null || pyr ? 'weight' : 'bw', weight: wt ?? (pyr ? Math.max(...ws.filter((x) => x != null)) : null), step: isTime ? 0 : 2.5, sets: 3, min: isTime ? 30 : 10, max: isTime ? 45 : 15, warm: '', note: '', video: yt(name), muscle: g.muscle, sec: g.sec, rest: 0, setup: '' };
        names[normName(name)] = id; newEx++;
      }
      const wk = weekKey(d);
      let s = index[d + '|' + w];
      if (!s) { s = { id: newId(), d, w, e: [], t: Date.now() + added }; (S.weeks[wk] = S.weeks[wk] || []).push(s); index[d + '|' + w] = s; }
      if (s.e.some((x) => x.x === id)) { skipped++; continue; }
      const en = { x: id, r: trimNulls(r) };
      if (pyr) {
        const wsT = ws.slice(0, en.r.length);
        const uniq = new Set(wsT.filter((x, i) => x != null && en.r[i] != null));
        if (uniq.size > 1) { en.ws = wsT; en.wt = Math.max(...uniq); } else en.wt = [...uniq][0] ?? wt;
      } else if (wt != null) en.wt = wt;
      if (c[3]) en.wu = c[3];
      s.e.push(en); added++; touched.add(weekKey(s.d));
    }
    touchData();
    return { added, skipped, newEx, touched: [...touched] };
  }
  function openImport() {
    openModal(`<h3>Импорт журнала</h3>
      <p class="hint">Выбери файл (.tsv, .csv, .txt) или вставь строки из таблицы. Столбцы: Дата, Тренировка, Упражнение, Разминка, Вес, Подход 1, Подход 2, Подход 3. Подход можно записать как «30×12», если вес в подходах разный. Записи, которые уже есть в журнале, пропускаются.</p>
      <label class="btn wide filebtn">📄 Выбрать файл<input type="file" id="imp-file" accept=".tsv,.csv,.txt,text/plain,text/csv,text/tab-separated-values"></label>
      <textarea id="imp-text" placeholder="02.12.2026	B	Жим от груди (chest press)	20×10	30	15	14	13"></textarea>
      <div class="actions"><button class="btn primary" data-act="do-import">Импортировать</button><button class="btn" data-act="close">Отмена</button></div>`);
  }
  async function doImport(btn) {
    const res = importText($('#imp-text').value);
    if (!res.added) { await alertBox(`Ничего не добавлено. Пропущено строк: ${res.skipped}.`); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'Сохраняю…'; }
    for (const k of res.touched) await saveWeek(k);
    if (res.newEx) await saveProgram();
    closeModal();
    await alertBox(`Добавлено записей: ${res.added}. Пропущено: ${res.skipped}.${res.newEx ? ` Новых упражнений: ${res.newEx} — они в журнале и прогрессе, в тренировки их можно добавить в «Программе».` : ''}`);
    render();
  }

  // ───────────────────────── Резервная копия (JSON) ─────────────────────────
  function backupText() {
    const weeks = {}; for (const [k, arr] of Object.entries(S.weeks)) if (arr.length) weeks[k] = arr;
    return JSON.stringify({ app: 'gym_assist', v: 1, exported: new Date().toISOString(), program: S.program, settings: S.settings, weeks, body: S.body });
  }
  function openBackup() {
    const text = backupText();
    openModal(`<h3>Резервная копия</h3>
      <p class="hint">Программа, настройки и весь журнал одним текстом. Скопируй и сохрани в заметках или отправь себе в чат. Восстановить можно на любом устройстве.</p>
      <textarea readonly id="bak-out">${esc(text)}</textarea>
      <div class="actions"><button class="btn primary" data-act="copy-backup">Копировать</button><button class="btn" data-act="close">Закрыть</button></div>`);
  }
  function openRestore() {
    openModal(`<h3>Восстановление из копии</h3>
      <p class="hint">Выбери файл копии или вставь её текст. Внимание: текущие программа, настройки и журнал будут полностью заменены.</p>
      <label class="btn wide filebtn">📄 Выбрать файл<input type="file" id="bak-file" accept=".json,application/json,text/plain"></label>
      <textarea id="bak-text" placeholder='{"app":"gym_assist",…}'></textarea>
      <div class="actions"><button class="btn danger" data-act="do-restore">Восстановить</button><button class="btn" data-act="close">Отмена</button></div>`);
  }
  function parseBackup(text) {
    const o = parseJSON(String(text || '').trim());
    if (!o || o.app !== 'gym_assist' || o.v !== 1) return null;
    if (!o.program || typeof o.program !== 'object' || !o.program.exercises || !o.program.workouts) return null;
    if (!o.weeks || typeof o.weeks !== 'object') return null;
    const weeks = {}; let n = 0;
    for (const arr of Object.values(o.weeks)) {
      if (!Array.isArray(arr)) return null;
      for (const sess of arr) {
        if (!sess || typeof sess.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(sess.d || '') || !Array.isArray(sess.e)) return null;
        (weeks[weekKey(sess.d)] = weeks[weekKey(sess.d)] || []).push(sess); n++;
      }
    }
    return { body: cleanBody(o.body), program: o.program, settings: o.settings && typeof o.settings === 'object' ? o.settings : {}, weeks, n };
  }
  async function doRestore(btn) {
    const b = parseBackup($('#bak-text').value);
    if (!b) { await alertBox('Это не похоже на резервную копию приложения.'); return; }
    if (!(await confirmBox(`Заменить текущие данные копией (тренировок: ${b.n})? Это нельзя отменить.`))) return;
    if (btn) { btn.disabled = true; btn.textContent = 'Восстанавливаю…'; }
    const oldKeys = Object.keys(S.weeks);
    S.weeks = b.weeks;
    S.program = normalizeProgram(b.program);
    S.settings = { ...DEFAULT_SETTINGS, ...b.settings };
    S.body = b.body;
    S.draft = null; saveDraft(); touchData();
    await saveProgram(); await saveSettings(); await saveBody();
    for (const k of new Set([...oldKeys, ...Object.keys(b.weeks)])) await saveWeek(k);
    closeModal(); render(); toast(`Восстановлено тренировок: ${b.n}`);
  }

  // ───────────────────────── Прогресс ─────────────────────────
  function weeklySets(fromDate, toDate) {
    const out = {}; // weekId -> {group: sets}
    for (const s of sessions()) {
      if (s.d < fromDate || s.d > toDate) continue;
      const wid = weekId(s.d); const o = (out[wid] = out[wid] || {});
      for (const en of s.e) {
        const ex = P().exercises[en.x]; if (!ex || !ex.muscle) continue;
        const n = repCount(en.r);
        o[ex.muscle] = (o[ex.muscle] || 0) + n;
        for (const g of ex.sec || []) o[g] = (o[g] || 0) + n * 0.5;
      }
    }
    return out;
  }
  function volumeHtml() {
    const today = todayStr();
    const mon = mondayOf(today);
    const weeks = [0, 1, 2, 3].map((i) => weekId(addDays(mon, -7 * i)));
    const data = weeklySets(addDays(mon, -21), addDays(mon, 6));
    const groups = Object.keys(MUSCLES).filter((g) => weeks.some((w) => data[w] && data[w][g]));
    if (!groups.length) return '';
    const rows = groups.map((g) => {
      const vals = weeks.map((w) => (data[w] && data[w][g]) || 0);
      return { g, now: vals[0], avg: sum(vals.slice(1)) / 3 };
    });
    const max = Math.max(12, ...rows.map((r) => Math.max(r.now, r.avg)));
    let h = `<h2>Рабочие подходы за неделю</h2><div class="card"><div class="vol-head"><span></span><span>эта</span><span>ср. 3 прошлых</span></div>`;
    for (const r of rows) {
      h += `<div class="vol"><span>${MUSCLES[r.g]}</span><b>${fmtNum(Math.round(r.now * 2) / 2)}</b><span class="bar"><i style="width:${Math.min(100, (r.avg / max) * 100)}%"></i><em style="left:${(10 / max) * 100}%"></em></span><b class="avg">${fmtNum(Math.round(r.avg * 2) / 2)}</b></div>`;
    }
    h += `<p class="hint" style="margin:8px 0 0">Подходы с повторами; вспомогательные мышцы считаются как ½. Чёрточка — ориентир ~10 подходов в неделю для роста мышц.</p></div>`;
    return h;
  }
  function bodyHtml() {
    const b = S.body;
    const sum1 = b.length ? `${fmtNum(b[b.length - 1].kg)} кг · ${round2(b[b.length - 1].kg - b[0].kg) > 0 ? '+' : ''}${fmtNum(round2(b[b.length - 1].kg - b[0].kg))} с ${fmtShort(b[0].d)}` : 'Пока нет записей';
    let h = `<div class="card"><button class="exhead" data-act="toggle-body" aria-expanded="${S.bodyOpen}"><div><div class="ex-name">⚖️ Вес тела</div><div class="meta">${esc(sum1)}</div></div><span class="chev">${S.bodyOpen ? '▾' : '▸'}</span></button>`;
    if (!S.bodyOpen) return h + `</div>`;
    h += `<div class="grid2" style="margin-top:12px">
      <label class="field"><span>Дата</span><input type="date" id="bw-date" value="${todayStr()}"></label>
      <label class="field"><span>Вес, кг</span><input id="bw-kg" inputmode="decimal" placeholder="${b.length ? esc(fmtNum(b[b.length - 1].kg)) : '75,5'}"></label>
    </div><button class="btn primary wide" data-act="bw-add">Записать</button>`;
    if (b.length) {
      const first = b[0], last = b[b.length - 1], delta = round2(last.kg - first.kg);
      const kgs = b.map((x) => x.kg);
      h += `<div class="stats" style="margin-top:12px">
        <div><b>${fmtNum(last.kg)}</b><span>сейчас</span></div>
        <div><b>${fmtNum(first.kg)}</b><span>старт</span></div>
        <div><b>${delta > 0 ? '+' : ''}${fmtNum(delta)}</b><span>изменение</span></div>
        <div><b>${fmtNum(Math.min(...kgs))}</b><span>мин</span></div>
        <div><b>${fmtNum(Math.max(...kgs))}</b><span>макс</span></div></div>`;
      if (b.length >= 2) h += chartSvg(b.map((x) => ({ d: x.d, v: x.kg })), false);
      h += b.slice(-5).reverse().map((x) => `<div class="logline keep"><span>${fmtDate(x.d)}</span><span><b>${fmtNum(x.kg)} кг</b> <button class="icon" data-act="bw-del" data-d="${esc(x.d)}" aria-label="Удалить">🗑️</button></span></div>`).join('');
    }
    return h + `</div>`;
  }
  function renderProgress() {
    const seen = new Set(); const ids = [];
    for (const w of P().order) for (const id of P().workouts[w] || []) if (!seen.has(id)) { seen.add(id); ids.push(id); }
    const extra = Object.keys(P().exercises).filter((id) => !seen.has(id) && historyFor(id).length);
    const { best } = records();
    const mode = S.chartMode;
    let h = volumeHtml() + bodyHtml();
    h += `<div class="seg wide-seg"><button class="seg-btn ${mode === 'weight' ? 'on' : ''}" data-act="chart" data-m="weight">График веса</button><button class="seg-btn ${mode === 'ton' ? 'on' : ''}" data-act="chart" data-m="ton">Тоннаж</button><button class="seg-btn ${mode === 'rm' ? 'on' : ''}" data-act="chart" data-m="rm">Оценка 1ПМ</button></div>`;
    let any = false; const empty = [];
    const block = (id) => {
      const ex = P().exercises[id]; if (!ex) return '';
      const hist = historyFor(id);
      if (!hist.length) { empty.push(ex.name); return ''; }
      any = true;
      const ws = workoutsOf(id);
      const open = !!S.openEx[id];
      const last = hist[hist.length - 1];
      const b = best[id] || {};
      const brief = ex.type === 'weight' ? `${fmtNum(last.wt)} кг · ${fmtShort(last.d)}` : `${entryStr(ex, last)} · ${fmtShort(last.d)}`;
      let c = `<div class="card"><button class="exhead" data-act="toggle-ex" data-id="${esc(id)}" aria-expanded="${open}"><div><div class="ex-name">${esc(ex.name)}</div>
        <div class="meta">${ws.map((w) => `<span class="badge wk-${esc(w)}">${esc(w)}</span>`).join(' ')}${open ? '' : ` ${esc(brief)}`}</div></div><span class="nowrap">${ws.length ? chipHtml(recommend(id), ex) : ''} <span class="chev">${open ? '▾' : '▸'}</span></span></button>`;
      if (!open) return c + `</div>`;
      if (ex.type === 'weight') {
        const wts = hist.map((x) => x.wt).filter((x) => x != null);
        const start = wts[0], lw = last.wt, delta = round2((lw ?? 0) - (start ?? 0));
        c += `<div class="stats">
          <div><b>${fmtNum(start)}</b><span>старт</span></div>
          <div><b>${fmtNum(lw)}</b><span>сейчас</span></div>
          <div><b>${fmtNum(b.wt)}</b><span>лучший</span></div>
          <div class="${delta > 0 ? 'pos' : ''}"><b>${delta > 0 ? '+' : ''}${fmtNum(delta)}</b><span>прирост</span></div>
          <div><b>${hist.length}</b><span>занятий</span></div></div>`;
        c += `<div class="meta" style="margin-top:8px">🏆 вес ${fmtNum(b.wt)} кг (${fmtShort(b.wtD)}) · тоннаж ${fmtBig(b.ton)} кг (${fmtShort(b.tonD)})</div>`;
        c += `<div class="meta">Последний раз ${fmtShort(last.d)}: ${esc(entryStr(ex, last))} · тоннаж ${fmtBig(tonnage(last))} кг</div>`;
        const rms = hist.map((x) => ({ d: x.d, v: e1rm(x) })).filter((p) => p.v != null);
        if (rms.length) {
          const top = rms.reduce((a, p) => (p.v > a.v ? p : a));
          c += `<div class="meta">Расчётный 1ПМ сейчас ${fmtNum(rms[rms.length - 1].v)} кг · лучший ${fmtNum(top.v)} кг (${fmtShort(top.d)})</div>`;
        }
        const pts = (mode === 'rm' ? rms : hist.map((x) => ({ d: x.d, v: mode === 'ton' ? tonnage(x) : x.wt }))).filter((p) => p.v != null);
        if (pts.length >= 2) c += chartSvg(pts, mode === 'ton');
      } else {
        c += `<div class="meta">Последний раз ${fmtShort(last.d)}: ${esc(entryStr(ex, last))} · 🏆 сумма ${fmtNum(b.tot)}${unitOf(ex)} (${fmtShort(b.totD)}) · тренировок ${hist.length}</div>`;
      }
      return c + `</div>`;
    };
    let body = '';
    for (const id of ids) body += block(id);
    let old = '';
    for (const id of extra) old += block(id);
    if (!any) h = volumeHtml() + bodyHtml() + `<div class="empty">Здесь появятся графики и подходы по группам мышц, когда в журнале будут записи.</div>`;
    else {
      h += body;
      if (old) h += `<h2>Другие упражнения из журнала</h2>` + old;
      if (empty.length) h += `<h2>Ещё без записей</h2><div class="card"><div class="meta">${empty.map(esc).join(' · ')}</div></div>`;
    }
    $('#app').innerHTML = h;
  }
  function chartSvg(pts, big) {
    const Wd = 320, H = 120, pl = big ? 40 : 30, pr = 8, pt = 10, pb = 18;
    const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs);
    if (hi === lo) { hi += 1; lo -= 1; }
    const x = (i) => pl + (pts.length === 1 ? 0 : (i * (Wd - pl - pr)) / (pts.length - 1));
    const y = (v) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
    const f = big ? fmtBig : fmtNum;
    const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    return `<svg class="chart" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" role="img" aria-label="График">
      <line x1="${pl}" x2="${Wd - pr}" y1="${y(hi)}" y2="${y(hi)}" stroke="currentColor" stroke-opacity=".12"/>
      <line x1="${pl}" x2="${Wd - pr}" y1="${y(lo)}" y2="${y(lo)}" stroke="currentColor" stroke-opacity=".12"/>
      <line x1="${pl}" x2="${Wd - pr}" y1="${y((hi + lo) / 2)}" y2="${y((hi + lo) / 2)}" stroke="currentColor" stroke-opacity=".08"/>
      <text x="2" y="${y(hi) + 3}">${f(hi)}</text><text x="2" y="${y((hi + lo) / 2) + 3}">${f((hi + lo) / 2)}</text><text x="2" y="${y(lo) + 3}">${f(lo)}</text>
      <polyline points="${line}" fill="none" stroke="var(--btn)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${pts.length <= 40 ? pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" fill="var(--btn)"/>`).join('') : ''}
      <text x="${pl}" y="${H - 4}">${fmtShort(pts[0].d)}${pts[0].d.slice(0, 4) !== pts[pts.length - 1].d.slice(0, 4) ? '.' + pts[0].d.slice(2, 4) : ''}</text><text x="${Wd - pr}" y="${H - 4}" text-anchor="end">${fmtShort(pts[pts.length - 1].d)}</text>
    </svg>`;
  }

  // ───────────────────────── Программа и настройки ─────────────────────────
  function renderProgram() {
    let h = '';
    for (const w of P().order) {
      h += `<h2><span class="badge wk-${esc(w)}">${esc(w)}</span> Тренировка ${esc(w)}</h2><div class="card">`;
      for (const id of P().workouts[w] || []) {
        const ex = P().exercises[id]; if (!ex) continue;
        h += `<button class="prow" data-act="edit-ex" data-id="${esc(id)}" data-w="${esc(w)}"><b>${esc(ex.name)}</b><span>${ex.type === 'weight' ? fmtNum(ex.weight) + ' кг · ' : ''}${esc(scheme(ex))}</span></button>`;
      }
      h += `<button class="add" data-act="add-ex" data-w="${esc(w)}">+ Добавить упражнение</button></div>`;
    }
    const st = S.settings;
    const today = todayStr();
    h += `<h2>Настройки</h2><div class="card">
      <div class="grid3">
        <label class="field"><span>Отдых по умолч., сек</span><input inputmode="numeric" data-set="rest" value="${esc(st.rest)}"></label>
        <label class="field"><span>Цель, трен./нед.</span><input inputmode="numeric" data-set="weekGoal" value="${esc(st.weekGoal)}"></label>
        <label class="field"><span>Разгрузка, −%</span><input inputmode="numeric" data-set="deloadPct" value="${esc(st.deloadPct)}"></label>
        <label class="field"><span>Перерыв, дней</span><input inputmode="numeric" data-set="breakDays" value="${esc(st.breakDays)}"></label>
        <label class="field"><span>После перерыва, −%</span><input inputmode="numeric" data-set="breakPct" value="${esc(st.breakPct)}"></label>
      </div>
      <label class="warm" style="margin:0 0 10px"><input type="checkbox" id="set-sound" ${st.sound ? 'checked' : ''}> Звук в конце отдыха</label>
      <p class="hint">Отдых можно задать для каждого упражнения отдельно в его карточке. Если с прошлой тренировки прошло больше указанного числа дней, рекомендованные веса снижаются.</p>
      ${deloadActive(today) ? `<button class="btn wide" data-act="deload-stop">Завершить разгрузочную неделю</button>` : `<button class="btn wide" data-act="deload-start">🪶 Начать разгрузочную неделю</button>`}
      ${ver('8.0') && tg.addToHomeScreen && S.homeStatus !== 'added' && S.homeStatus !== 'unsupported' ? `<button class="btn wide" data-act="home" style="margin-top:8px">📱 Добавить на главный экран</button>` : ''}
      <p class="hint" style="margin-top:10px">Данные: ${Store.mode === 'cloud' ? 'облако Telegram (видны на всех твоих устройствах)' : 'только этот браузер (демо-режим, открыто не в Telegram)'}.</p>
      <div class="toolbar" style="margin-top:8px"><button class="btn small" data-act="backup">💾 Резервная копия</button><button class="btn small" data-act="restore">♻️ Восстановить</button></div>
      <button class="btn danger wide" data-act="reset-program">Сбросить программу к исходной</button>
    </div>`;
    $('#app').innerHTML = h;
  }

  function exForm(ex, opts) {
    const t = ex.type || 'weight';
    return `<label class="field"><span>Название</span><input id="f-name" value="${esc(ex.name || '')}"></label>
      <div class="grid2">
        <label class="field"><span>Тип</span><select id="f-type">
          <option value="weight" ${t === 'weight' ? 'selected' : ''}>Вес + повторы</option>
          <option value="bw" ${t === 'bw' ? 'selected' : ''}>Только повторы</option>
          <option value="time" ${t === 'time' ? 'selected' : ''}>Время, сек</option></select></label>
        <label class="field"><span>Группа мышц</span><select id="f-muscle"><option value="">—</option>${Object.entries(MUSCLES).map(([k, v]) => `<option value="${k}" ${ex.muscle === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <div class="grid2">
        <label class="field"><span>Стартовый вес, кг</span><input id="f-weight" inputmode="decimal" value="${esc(fmtNum(ex.weight))}"></label>
        <label class="field"><span>Шаг веса, кг</span><input id="f-step" inputmode="decimal" value="${esc(fmtNum(ex.step))}"></label>
      </div>
      <p class="hint">Стартовый вес используется, пока по упражнению нет записей в журнале. Дальше вес предлагается по журналу.</p>
      <div class="grid3">
        <label class="field"><span>Подходов</span><input id="f-sets" inputmode="numeric" value="${esc(ex.sets || 3)}"></label>
        <label class="field"><span>Повторов от</span><input id="f-min" inputmode="numeric" value="${esc(ex.min ?? 10)}"></label>
        <label class="field"><span>до</span><input id="f-max" inputmode="numeric" value="${esc(ex.max ?? 15)}"></label>
      </div>
      <div class="grid2">
        <label class="field"><span>Разминка (напр. 20×10)</span><input id="f-warm" value="${esc(ex.warm || '')}"></label>
        <label class="field"><span>Отдых, сек</span><input id="f-rest" inputmode="numeric" value="${esc(ex.rest || '')}" placeholder="${esc(S.settings.rest)}"></label>
      </div>
      <label class="field"><span>Настройки тренажёра</span><input id="f-setup" value="${esc(ex.setup || '')}" placeholder="сиденье 4, спинка 2"></label>
      <label class="field"><span>Заметка</span><input id="f-note" value="${esc(ex.note || '')}"></label>
      <label class="field"><span>Ссылка на видео</span><input id="f-video" inputmode="url" value="${esc(ex.video || '')}" placeholder="https://youtu.be/…"></label>
      ${opts || ''}`;
  }
  function readForm(prev = {}) {
    const type = $('#f-type').value;
    const sets = Math.max(1, Math.min(10, Math.round(num($('#f-sets').value) || 3)));
    let min = Math.round(num($('#f-min').value) || 10), max = Math.round(num($('#f-max').value) || 15);
    if (min > max) [min, max] = [max, min];
    const muscle = $('#f-muscle').value;
    return {
      name: $('#f-name').value.trim(), type,
      weight: type === 'weight' ? num($('#f-weight').value) : null,
      step: type === 'weight' ? (num($('#f-step').value) || 2.5) : 0,
      sets, min, max, muscle,
      sec: muscle === prev.muscle ? (prev.sec || []) : guessMuscle($('#f-name').value).muscle === muscle ? guessMuscle($('#f-name').value).sec : [],
      rest: Math.max(0, Math.round(num($('#f-rest').value) || 0)),
      setup: $('#f-setup').value.trim(),
      warm: $('#f-warm').value.trim(), note: $('#f-note').value.trim(), video: $('#f-video').value.trim(),
    };
  }
  function openEditEx(id, w) {
    const ex = P().exercises[id]; if (!ex) return;
    const shared = workoutsOf(id).length > 1 ? `<p class="hint">Упражнение есть в нескольких тренировках: изменения применятся везде.</p>` : '';
    openModal(`<h3>Упражнение</h3>${exForm(ex, shared)}
      <div class="actions"><button class="btn primary" data-act="save-ex" data-id="${esc(id)}">Сохранить</button></div>
      <div class="actions"><button class="btn" data-act="move-ex" data-dir="-1" data-id="${esc(id)}" data-w="${esc(w)}">↑ Выше</button><button class="btn" data-act="move-ex" data-dir="1" data-id="${esc(id)}" data-w="${esc(w)}">↓ Ниже</button></div>
      <div class="actions"><button class="btn danger" data-act="remove-ex" data-id="${esc(id)}" data-w="${esc(w)}">Убрать из тренировки ${esc(w)}</button></div>
      <p class="hint">История упражнения в журнале останется.</p>`);
  }
  function openAddEx(w) {
    const inW = P().workouts[w] || [];
    const others = Object.entries(P().exercises).filter(([id]) => !inW.includes(id)).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ru'));
    const pick = others.length ? `<label class="field"><span>Взять готовое</span><select id="f-pick"><option value="">— новое упражнение —</option>${others.map(([id, ex]) => `<option value="${esc(id)}">${esc(ex.name)}</option>`).join('')}</select></label>` : '';
    openModal(`<h3>Добавить в тренировку ${esc(w)}</h3>${pick}<div id="new-ex-form">${exForm({ type: 'weight', weight: null, step: 2.5, sets: 3, min: 10, max: 15 })}</div>
      <div class="actions"><button class="btn primary" data-act="add-ex-save" data-w="${esc(w)}">Добавить</button><button class="btn" data-act="close">Отмена</button></div>`);
  }
  function openSetup(id) {
    const ex = P().exercises[id]; if (!ex) return;
    openModal(`<h3>${esc(ex.name)}</h3>
      <label class="field"><span>Настройки тренажёра</span><input id="f-setup-only" value="${esc(ex.setup || '')}" placeholder="сиденье 4, спинка 2, рукояти 3"></label>
      <label class="field"><span>Отдых между подходами, сек</span><input id="f-rest-only" inputmode="numeric" value="${esc(ex.rest || '')}" placeholder="${esc(S.settings.rest)}"></label>
      <div class="actions"><button class="btn primary" data-act="save-setup" data-id="${esc(id)}">Сохранить</button><button class="btn" data-act="close">Отмена</button></div>`);
  }

  // ───────────────────────── Общий рендер ─────────────────────────
  function renderBanner() {
    const b = $('#banner');
    if (!IN_TG) b.textContent = 'Демо-режим: страница открыта не в Telegram, данные хранятся только в этом браузере.';
    else if (Store.mode === 'cloud' && !Store.online) b.textContent = 'Нет связи с облаком Telegram. Записи сохранены на телефоне и отправятся позже.';
    else if (IN_TG && Store.mode !== 'cloud') b.textContent = 'Эта версия Telegram не поддерживает облачное хранилище: данные хранятся только на этом устройстве. Обнови Telegram.';
    else b.textContent = '';
  }
  function updateSaveButton() {
    const busy = draftHasData();
    const show = S.tab === 'today' && busy;
    if (IN_TG && tg.MainButton) {
      if (show) { tg.MainButton.setText(S.draft && S.draft.id ? 'Сохранить изменения' : 'Сохранить тренировку'); tg.MainButton.show(); } else tg.MainButton.hide();
      try {
        if (ver('6.2')) { if (busy) tg.enableClosingConfirmation(); else tg.disableClosingConfirmation(); }
        if (ver('7.7')) { if (busy) tg.disableVerticalSwipes(); else tg.enableVerticalSwipes(); }
      } catch { /* */ }
    } else {
      $('#save-bar').hidden = !show;
      document.body.classList.toggle('has-savebar', show);
      const b = $('#save-bar button'); if (b && S.draft) b.textContent = S.draft.id ? 'Сохранить изменения' : 'Сохранить тренировку';
    }
  }
  function render() {
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
    if (S.tab === 'today') renderToday();
    else if (S.tab === 'log') renderLog();
    else if (S.tab === 'progress') renderProgress();
    else renderProgram();
    renderBanner();
    updateSaveButton();
  }
  function setTab(t) { S.tab = t; if (t === 'log') S.logLimit = 30; render(); window.scrollTo(0, 0); }

  // ───────────────────────── События ─────────────────────────
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('click', async (ev) => {
    const navBtn = ev.target.closest('#nav button');
    if (navBtn) { setTab(navBtn.dataset.tab); return; }
    if (ev.target.id === 'modal') { closeModal(); return; }
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act;
    const card = el.closest('.card[data-ex]');
    const exId = card && card.dataset.ex;
    switch (act) {
      case 'pick-w': S.draft.w = el.dataset.w; saveDraft(); renderToday(); break;
      case 'cancel-edit': S.draft = null; saveDraft(); setTab('log'); break;
      case 'wt-minus': case 'wt-plus': {
        const ex = P().exercises[exId]; const en = entryFor(exId);
        const sets = setsFor(ex, S.draft.d); const sug = sugWeights(recommend(exId, draftCtx()), sets);
        const step = ex.step || 1; const ws = [];
        for (let i = 0; i < sets; i++) { const cur = wAt(en, i, sug); ws.push(cur == null ? null : Math.max(0, round2(cur + (act === 'wt-plus' ? step : -step)))); }
        en.ws = ws; delete en.wt;
        refreshCard(card); haptic('light'); saveDraft(); break;
      }
      case 'repeat': {
        const ex = P().exercises[exId]; const en = entryFor(exId);
        const rc = recommend(exId, draftCtx()); const sets = setsFor(ex, S.draft.d);
        en.r = Array.from({ length: sets }, (_, i) => (rc.last.r[i] != null ? rc.last.r[i] : null));
        if (ex.type === 'weight') { en.ws = sugWeights(rc, sets); delete en.wt; }
        if (!S.draft.st && !S.draft.id) S.draft.st = Date.now();
        refreshCard(card); haptic('light'); saveDraft(); break;
      }
      case 'video': openLink(P().exercises[exId].video); break;
      case 'setup': openSetup(exId); break;
      case 'save-setup': {
        const ex = P().exercises[el.dataset.id];
        ex.setup = $('#f-setup-only').value.trim();
        ex.rest = Math.max(0, Math.round(num($('#f-rest-only').value) || 0));
        await saveProgram(); closeModal(); render(); toast('Сохранено'); break;
      }
      case 'save': saveSession(); break;
      case 'timer-stop': stopTimer(); break;
      case 'timer-add': if (S.timerEnd) { const left = Math.round((S.timerEnd - Date.now()) / 1000) + 30; startTimer(left); } break;
      case 'deload-start': {
        const d = todayStr();
        S.settings.deloadFrom = d; S.settings.deloadUntil = addDays(d, 6); S.settings.lastDeload = addDays(d, 6);
        await saveSettings(); toast('Разгрузочная неделя началась'); render(); break;
      }
      case 'deload-stop': {
        const d = todayStr();
        S.settings.deloadUntil = addDays(d, -1); S.settings.lastDeload = d;
        await saveSettings(); toast('Разгрузка завершена'); render(); break;
      }
      case 'deload-snooze': S.settings.deloadSnooze = addDays(todayStr(), 7); await saveSettings(); render(); break;
      case 'home': try { tg.addToHomeScreen(); } catch { /* */ } break;
      case 'toggle-ex': S.openEx[el.dataset.id] = !S.openEx[el.dataset.id]; renderProgress(); break;
      case 'toggle-body': S.bodyOpen = !S.bodyOpen; renderProgress(); break;
      case 'chart': S.chartMode = el.dataset.m; renderProgress(); break;
      case 'more-log': S.logLimit += 30; renderLog(); break;
      case 'edit': editSession(el.dataset.id); break;
      case 'del': deleteSession(el.dataset.id); break;
      case 'export': openExport(); break;
      case 'copy-export': { const ok = await copyText(exportText(), $('#exp-text')); toast(ok ? 'Скопировано' : 'Выдели текст и скопируй вручную'); break; }
      case 'import': openImport(); break;
      case 'bw-add': {
        const kg = num($('#bw-kg').value); const d = $('#bw-date').value;
        if (kg == null || kg < 20 || kg > 400) { await alertBox('Укажи вес в килограммах, например 75,5'); return; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) { await alertBox('Укажи дату'); return; }
        S.body = cleanBody([...S.body.filter((x) => x.d !== d), { d, kg: round2(kg) }]);
        await saveBody(); haptic('light'); renderProgress(); toast('Записано'); break;
      }
      case 'bw-del': {
        if (!(await confirmBox('Удалить запись о весе?'))) return;
        S.body = S.body.filter((x) => x.d !== el.dataset.d); await saveBody(); renderProgress(); break;
      }
      case 'backup': openBackup(); break;
      case 'restore': openRestore(); break;
      case 'do-restore': doRestore(el); break;
      case 'copy-backup': { const ok = await copyText($('#bak-out').value, $('#bak-out')); toast(ok ? 'Скопировано' : 'Выдели текст и скопируй вручную'); break; }
      case 'do-import': doImport(el); break;
      case 'close': closeModal(); break;
      case 'edit-ex': openEditEx(el.dataset.id, el.dataset.w); break;
      case 'add-ex': openAddEx(el.dataset.w); break;
      case 'save-ex': {
        const ex = P().exercises[el.dataset.id];
        const f = readForm(ex); if (!f.name) { await alertBox('Укажи название'); return; }
        Object.assign(ex, f);
        await saveProgram(); closeModal(); render(); toast('Сохранено'); break;
      }
      case 'move-ex': {
        const list = P().workouts[el.dataset.w]; const i = list.indexOf(el.dataset.id); const j = i + Number(el.dataset.dir);
        if (i < 0 || j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        await saveProgram(); closeModal(); render(); break;
      }
      case 'remove-ex': {
        if (!(await confirmBox('Убрать упражнение из тренировки? История в журнале останется.'))) return;
        const w = el.dataset.w; P().workouts[w] = P().workouts[w].filter((x) => x !== el.dataset.id);
        await saveProgram(); closeModal(); render(); break;
      }
      case 'add-ex-save': {
        const w = el.dataset.w; const pick = $('#f-pick') && $('#f-pick').value;
        let id = pick;
        if (!id) {
          const f = readForm(); if (!f.name) { await alertBox('Укажи название'); return; }
          if (!f.muscle) { const g = guessMuscle(f.name); f.muscle = g.muscle; f.sec = g.sec; }
          id = newId('x'); P().exercises[id] = { ...f, video: f.video || yt(f.name) };
        }
        (P().workouts[w] = P().workouts[w] || []).push(id);
        await saveProgram(); closeModal(); render(); toast('Добавлено'); break;
      }
      case 'reset-program': {
        if (!(await confirmBox('Вернуть исходную программу A/B/C? Журнал не удалится, но твои изменения в упражнениях пропадут.'))) return;
        const keepExtra = {};
        for (const [id, ex] of Object.entries(P().exercises)) if (!DEFAULT_PROGRAM.exercises[id]) keepExtra[id] = ex;
        S.program = clone(DEFAULT_PROGRAM); Object.assign(S.program.exercises, keepExtra);
        touchData(); await saveProgram(); render(); toast('Программа сброшена'); break;
      }
      default: break;
    }
  });

  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'd-date') return;
    if (t.matches && t.matches('.card[data-ex] .sw')) {
      const card = t.closest('.card'); const id = card.dataset.ex; const en = entryFor(id);
      const ex = P().exercises[id]; const sets = setsFor(ex, S.draft.d); const sug = sugWeights(recommend(id, draftCtx()), sets);
      const ws = Array.from({ length: sets }, (_, k) => wAt(en, k, sug));
      ws[Number(t.dataset.i)] = num(t.value);
      en.ws = ws; delete en.wt; saveDraft();
      const sh = card.querySelector('.wtshow'); if (sh) { const u = [...new Set(ws)]; sh.textContent = u.length === 1 ? (u[0] == null ? '–' : fmtNum(u[0])) : 'разные'; }
    } else if (t.matches && t.matches('.card[data-ex] .rep')) {
      const id = t.closest('.card').dataset.ex; const en = entryFor(id); const i = Number(t.dataset.i);
      if (en.r[i] == null) t.dataset.fresh = '1';
      en.r[i] = num(t.value); for (let k = 0; k < en.r.length; k++) if (en.r[k] === undefined) en.r[k] = null;
      if (!S.draft.st && !S.draft.id && en.r[i] != null) { S.draft.st = Date.now(); const e = $('#elapsed'); if (e) e.textContent = elapsedStr(); }
      const ex = P().exercises[id]; t.classList.remove('hit', 'low'); const c = repClass(ex, t.value); if (c) t.classList.add(c);
      saveDraft();
    }
  });
  document.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.id === 'd-date') {
      if (!t.value) return;
      S.draft.d = t.value;
      for (const [id, en] of Object.entries(S.draft.e)) if (!hasReps(en.r) && P().exercises[id] && P().exercises[id].type === 'weight') delete S.draft.e[id];
      saveDraft(); renderToday();
    } else if (t.matches('.card[data-ex] .wu')) {
      const en = entryFor(t.closest('.card').dataset.ex); en.wu = t.checked; saveDraft();
    } else if (t.matches('.card[data-ex] .rep')) {
      const fresh = t.dataset.fresh === '1'; delete t.dataset.fresh;
      if (fresh && !S.draft.id && num(t.value) != null) { const ex = P().exercises[t.closest('.card').dataset.ex]; startTimer(Number(ex.rest) || Number(S.settings.rest)); }
    } else if (t.matches('[data-set]')) {
      const k = t.dataset.set; const v = num(t.value);
      const [lo, hi] = SETTING_RANGE[k] || [0, 100000];
      if (v == null) { t.value = S.settings[k]; return; }
      const cl = Math.min(hi, Math.max(lo, Math.round(v)));
      t.value = cl; S.settings[k] = cl; await saveSettings(); toast('Настройки сохранены');
    } else if (t.id === 'set-sound') {
      S.settings.sound = t.checked; await saveSettings(); if (t.checked) { unlockAudio(); beep(); }
    } else if (t.id === 'f-pick') {
      const f = $('#new-ex-form'); if (f) f.hidden = !!t.value;
    } else if (t.id === 'bak-file' && t.files && t.files[0]) {
      const r = new FileReader();
      r.onload = () => { $('#bak-text').value = String(r.result || ''); toast('Файл загружен'); };
      r.readAsText(t.files[0], 'utf-8');
    } else if (t.id === 'imp-file' && t.files && t.files[0]) {
      const r = new FileReader();
      r.onload = () => { $('#imp-text').value = String(r.result || ''); toast(`Файл загружен: ${String(r.result || '').split('\n').length} строк`); };
      r.readAsText(t.files[0], 'utf-8');
    }
  });

  // ───────────────────────── Запуск ─────────────────────────
  function normalizeProgram(p) {
    if (!p || typeof p !== 'object' || !p.exercises || !p.workouts) return clone(DEFAULT_PROGRAM);
    p.order = Array.isArray(p.order) && p.order.length ? p.order : Object.keys(p.workouts);
    for (const [id, ex] of Object.entries(p.exercises)) {
      ex.type = ex.type || 'weight'; ex.sets = ex.sets || 3;
      ex.min = ex.min ?? 10; ex.max = ex.max ?? 15; ex.step = ex.step ?? (ex.type === 'weight' ? 2.5 : 0);
      const def = DEFAULT_PROGRAM.exercises[id];
      if (ex.muscle === undefined) { if (def) { ex.muscle = def.muscle; ex.sec = def.sec; } else { const g = guessMuscle(ex.name); ex.muscle = g.muscle; ex.sec = g.sec; } }
      if (!Array.isArray(ex.sec)) ex.sec = [];
      if (ex.rest === undefined) ex.rest = def ? def.rest : 0;
      if (ex.setup === undefined) ex.setup = '';
    }
    return p;
  }

  async function init() {
    if (tg) {
      try { tg.ready(); tg.expand && tg.expand(); } catch { /* */ }
      if (IN_TG && tg.MainButton) tg.MainButton.onClick(() => saveSession());
      if (IN_TG && ver('6.1') && tg.BackButton) tg.BackButton.onClick(() => closeModal());
      if (IN_TG && ver('8.0') && typeof tg.checkHomeScreenStatus === 'function') {
        try { tg.checkHomeScreenStatus((st) => { S.homeStatus = st; if (S.tab === 'program') renderProgram(); }); } catch { /* */ }
        if (typeof tg.onEvent === 'function') tg.onEvent('homeScreenAdded', () => { S.homeStatus = 'added'; if (S.tab === 'program') renderProgram(); });
      }
    }
    const data = await Store.loadAll();
    const storedProgram = parseJSON(data.program);
    S.program = normalizeProgram(storedProgram);
    S.settings = { ...DEFAULT_SETTINGS, ...(parseJSON(data.settings) || {}) };
    for (const [k, v] of Object.entries(data)) if (isWeekKey(k)) { const arr = parseJSON(v); if (Array.isArray(arr) && arr.length) S.weeks[k] = arr; }
    S.body = cleanBody(parseJSON(data.body));
    S.draft = parseJSON(ls.get(MP + 'draft'));
    if (S.draft && !S.draft.id && !draftHasData() && S.draft.d !== todayStr()) { S.draft = null; saveDraft(); }
    touchData();
    if (!storedProgram || storedProgram.v !== DEFAULT_PROGRAM.v) { S.program.v = DEFAULT_PROGRAM.v; saveProgram(); }
    render();
    setInterval(() => { const e = $('#elapsed'); if (e && S.tab === 'today') e.textContent = elapsedStr(); }, 30000);
  }

  window.__gym = { e1rm, backupText, parseBackup, S, Store, recommend, importText, exportText, weekKey, records, weekStats, stalledExercises, deloadSuggestion, weeklySets, sessions, touchData };
  init();
})();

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

  // ───────────────────────── Программа по умолчанию ─────────────────────────
  const yt = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q + ' техника');
  const W = (name, weight, o = {}) => ({ name, type: 'weight', weight, step: 2.5, sets: 3, min: 10, max: 15, warm: '', note: '', video: yt(name), ...o });
  const DEFAULT_PROGRAM = {
    v: 1,
    order: ['A', 'B', 'C'],
    startNext: 'B',
    exercises: {
      a_lp_narrow: W('Жим ногами (узкая постановка)', 140, { step: 5, warm: '100×10', note: 'Опускай платформу, только пока крестец прижат к спинке. Выдох на усилии', video: yt('жим ногами') }),
      a_adductor: W('Сведение ног', 44, { video: yt('сведение ног в тренажере') }),
      chest: W('Жим от груди (chest press)', 30, { warm: '20×10', video: yt('жим от груди в тренажере') }),
      a_latpull: W('Тяга верхнего блока широким хватом', 36, { warm: '25×10', note: 'К верху груди, без раскачки корпусом' }),
      a_lateral: W('Махи в стороны в тренажёре', 27, { min: 12, note: 'Ось тренажёра на уровне плеча, поднимать локтями. Вес примерный' }),
      a_calf: W('Подъёмы на икры сидя', 46, { note: 'Пауза 1 с в нижней точке' }),
      a_plank: { name: 'Планка', type: 'time', weight: null, step: 0, sets: 3, min: 30, max: 50, warm: '', note: 'Дышать ровно', video: yt('планка') },
      b_legcurl: W('Сгибания ног сидя', 35, { note: 'Вес примерный — новая точка отсчёта' }),
      b_row: W('Тяга сидя с упором в грудь', 33, { warm: '25×10', note: 'Сводить лопатки в конце движения' }),
      b_triceps: W('Разгибания на блоке (трицепс)', 27, { note: 'Локти прижаты к корпусу' }),
      b_biceps: W('Сгибания на бицепс', 27, { note: 'Без раскачки корпусом' }),
      b_reardelt: W('Задняя дельта (обратная бабочка)', 20, { min: 12, note: 'Вес примерный' }),
      b_deadbug: { name: 'Мёртвый жук', type: 'bw', weight: null, step: 0, sets: 3, min: 8, max: 10, warm: '', note: 'Повторы на каждую сторону, поясница прижата к полу', video: yt('упражнение мертвый жук') },
      b_birddog: { name: 'Птица-собака', type: 'time', weight: null, step: 0, sets: 3, min: 30, max: 40, warm: '', note: 'Дышать ровно', video: yt('упражнение птица собака') },
      c_lp_wide: W('Жим ногами (широкая постановка)', 150, { step: 5, warm: '100×10', note: 'Крестец прижат к спинке. Выдох на усилии', video: yt('жим ногами широкая постановка') }),
      c_legext: W('Разгибания ног', 46),
      c_row: W('Тяга горизонтального блока', 34, { warm: '25×10' }),
      c_smith: W('Жим в Смите сидя', 26, { note: 'Только сидя со спинкой. Выдох на усилии' }),
      c_abductor: W('Разведение ног', 45, { video: yt('разведение ног в тренажере') }),
      c_backext: W('Разгибание спины в тренажёре', 45, { note: 'Неполная амплитуда, без глубокого наклона вперёд' }),
      c_sideplank: { name: 'Боковая планка', type: 'time', weight: null, step: 0, sets: 3, min: 30, max: 40, warm: '', note: 'Секунды на каждую сторону', video: yt('боковая планка') },
    },
    workouts: {
      A: ['a_lp_narrow', 'a_adductor', 'chest', 'a_latpull', 'a_lateral', 'a_calf', 'a_plank'],
      B: ['b_legcurl', 'chest', 'b_row', 'b_triceps', 'b_biceps', 'b_reardelt', 'b_deadbug', 'b_birddog'],
      C: ['c_lp_wide', 'c_legext', 'c_row', 'c_smith', 'c_abductor', 'c_backext', 'c_sideplank'],
    },
  };
  const DEFAULT_SETTINGS = { rest: 120, breakDays: 14, breakPct: 10 };

  // ───────────────────────── Утилиты ─────────────────────────
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const parseJSON = (s) => { if (!s) return null; try { return JSON.parse(s); } catch { return null; } };
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => ymd(new Date());
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDate = (s) => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
  const fmtShort = (s) => { const [, m, d] = s.split('-'); return `${d}.${m}`; };
  const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
  const num = (v) => { if (v === '' || v == null) return null; const n = Number(String(v).trim().replace(',', '.')); return Number.isFinite(n) ? n : null; };
  const round2 = (n) => Math.round(n * 100) / 100;
  const roundTo = (v, step) => { const s = step > 0 ? step : 1; return round2(Math.round(v / s) * s); };
  const fmtNum = (n) => (n == null ? '' : String(round2(n)).replace('.', ','));
  const newId = (p = 's') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const trimNulls = (arr) => { const a = arr.slice(); while (a.length && a[a.length - 1] == null) a.pop(); return a; };
  const hasReps = (r) => Array.isArray(r) && r.some((n) => n != null);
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

  // ───────────────────────── Хранилище ─────────────────────────
  // Логические ключи: program, settings, log_YYYY_wWW. Значения длиннее CHUNK
  // в облаке режутся на части key__0, key__1… а в самом key лежит "@@chunks:N".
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
    chunks: {}, // key -> число частей в облаке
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
            const n = parseInt(v.slice(9), 10) || 0;
            this.chunks[k] = n;
            let s = '';
            for (let i = 0; i < n; i++) s += raw[`${k}__${i}`] || '';
            data[k] = s;
          } else data[k] = v;
        }
        // Локальные изменения, которые не успели уйти в облако, новее облачных.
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
      const prev = this.chunks[key] || 0;
      if (value.length <= CHUNK) {
        await cloud('setItem', key, value);
        for (let i = 0; i < prev; i++) await cloud('removeItem', `${key}__${i}`);
        this.chunks[key] = 0;
      } else {
        const n = Math.ceil(value.length / CHUNK);
        for (let i = 0; i < n; i++) await cloud('setItem', `${key}__${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
        await cloud('setItem', key, '@@chunks:' + n);
        for (let i = n; i < prev; i++) await cloud('removeItem', `${key}__${i}`);
        this.chunks[key] = n;
      }
    },
    async removeCloud(key) {
      const prev = this.chunks[key] || 0;
      await cloud('removeItem', key);
      for (let i = 0; i < prev; i++) await cloud('removeItem', `${key}__${i}`);
      this.chunks[key] = 0;
    },

    sync(key) {
      if (this.mode !== 'cloud') return Promise.resolve();
      this.queue = this.queue.then(async () => {
        try {
          const v = ls.get(DP + key);
          if (v == null) await this.removeCloud(key); else await this.writeCloud(key, v);
          this.setPending(this.pending().filter((k) => k !== key));
          if (!this.online) { this.online = true; renderBanner(); }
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
  const S = { program: null, settings: null, weeks: {}, draft: null, tab: 'today', timer: null };
  const P = () => S.program;

  function sessions() {
    const all = [];
    for (const arr of Object.values(S.weeks)) all.push(...arr);
    return all.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || 0) - (b.t || 0)));
  }
  function historyFor(exId, ctx = {}) {
    const out = [];
    for (const s of sessions()) {
      if (ctx.excludeId && s.id === ctx.excludeId) continue;
      if (ctx.before && s.d > ctx.before) continue;
      for (const en of s.e) if (en.x === exId && hasReps(en.r)) out.push({ ...en, d: s.d, w: s.w, sid: s.id });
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

  // ───────────────────────── Рекомендации ─────────────────────────
  // Двойная прогрессия: все рабочие подходы на верхней границе → +шаг.
  // Две тренировки подряд с подходом ниже нижней границы на том же весе → −шаг.
  // Перерыв больше breakDays → вес снижается на breakPct %.
  function recommend(exId, ctx = {}) {
    const ex = P().exercises[exId];
    const hist = historyFor(exId, ctx);
    const last = hist[hist.length - 1] || null;
    if (!ex) return { kind: 'none', weight: null, last };
    if (ex.type !== 'weight') return { kind: 'none', weight: null, last };
    if (!last || last.wt == null) return { kind: 'start', weight: ex.weight, last, text: 'Стартовый вес из программы' };
    const sets = ex.sets || 3;
    const date = ctx.before || todayStr();
    const prevSession = lastSessionBefore(date, ctx.excludeId);
    const gap = prevSession ? daysBetween(prevSession.d, date) : 0;
    if (gap > S.settings.breakDays) {
      const w = Math.max(ex.step || 1, roundTo(last.wt * (1 - S.settings.breakPct / 100), ex.step));
      return { kind: 'break', weight: w, last, gap, text: `Перерыв ${gap} дн.: вес −${S.settings.breakPct}%` };
    }
    const reps = last.r.slice(0, sets);
    const full = reps.length >= sets && reps.every((n) => n != null && n >= ex.max);
    if (full) return { kind: 'up', weight: round2(last.wt + ex.step), last, text: `Все подходы по ${ex.max}: +${fmtNum(ex.step)} кг` };
    const prev = hist[hist.length - 2];
    const low = (h) => h && h.r.some((n) => n != null && n < ex.min);
    if (prev && prev.wt === last.wt && low(last) && low(prev)) {
      return { kind: 'down', weight: Math.max(ex.step || 1, round2(last.wt - ex.step)), last, text: `Дважды меньше ${ex.min} повторов: −${fmtNum(ex.step)} кг` };
    }
    return { kind: 'keep', weight: last.wt, last, text: `Тот же вес, добирай до ${ex.max} в каждом подходе` };
  }
  function chipHtml(rc, ex) {
    if (!rc || !ex) return '';
    if (rc.kind === 'up') return `<span class="chip up" title="${esc(rc.text)}">↑ +${fmtNum(ex.step)} кг</span>`;
    if (rc.kind === 'down') return `<span class="chip down" title="${esc(rc.text)}">↓ −${fmtNum(ex.step)} кг</span>`;
    if (rc.kind === 'break') return `<span class="chip break" title="${esc(rc.text)}">⏸ −${S.settings.breakPct}%</span>`;
    if (rc.kind === 'keep') return `<span class="chip" title="${esc(rc.text)}">→ тот же вес</span>`;
    if (rc.kind === 'start') return `<span class="chip">старт</span>`;
    return '';
  }

  // ───────────────────────── Форматирование ─────────────────────────
  const unitOf = (ex) => (ex && ex.type === 'time' ? ' с' : '');
  const scheme = (ex) => `${ex.sets || 3} × ${ex.min}–${ex.max}${ex.type === 'time' ? ' с' : ''}`;
  function entryStr(ex, en) {
    const reps = (en.r || []).map((n) => (n == null ? '–' : fmtNum(n))).join(' / ');
    if (en.wt != null) return `${fmtNum(en.wt)} кг × ${reps}`;
    return reps + unitOf(ex);
  }

  // ───────────────────────── Диалоги ─────────────────────────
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
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }
  function openLink(url) {
    if (!url) return;
    if (tg && typeof tg.openLink === 'function' && IN_TG) tg.openLink(url); else window.open(url, '_blank', 'noopener');
  }
  async function copyText(text, ta) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fallback */ }
    try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch { return false; }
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
  const saveSettings = () => Store.set('settings', JSON.stringify(S.settings));
  function saveWeek(k) {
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

  function renderToday() {
    const dr = ensureDraft();
    const nextW = nextWorkout();
    let h = `<div class="today-head">
      <input type="date" id="d-date" value="${esc(dr.d)}">
      <div class="seg">${P().order.map((w) => `<button class="seg-btn wk-${esc(w)} ${w === dr.w ? 'on' : ''}" data-act="pick-w" data-w="${esc(w)}">${esc(w)}${w === nextW && !dr.id && w !== dr.w ? '<i>след.</i>' : ''}</button>`).join('')}</div>
    </div>`;
    if (dr.id) h += `<div class="banner"><span>Редактирование тренировки от ${fmtDate(dr.orig || dr.d)}</span><button class="btn small" data-act="cancel-edit">Отменить</button></div>`;
    const prev = lastSessionBefore(dr.d, dr.id);
    const gap = prev ? daysBetween(prev.d, dr.d) : 0;
    if (gap > S.settings.breakDays) h += `<div class="banner warn">Перерыв ${gap} дн. Веса снижены на ${S.settings.breakPct}% — первую тренировку сделай полегче.</div>`;
    const ids = draftIds();
    if (!ids.length) h += `<div class="empty">В тренировке ${esc(dr.w)} нет упражнений. Добавь их во вкладке «Программа».</div>`;
    for (const id of ids) h += cardHtml(id);
    $('#app').innerHTML = h;
  }

  function cardHtml(id) {
    const ex = P().exercises[id]; if (!ex) return '';
    const dr = S.draft; const en = dr.e[id] || {};
    const rc = recommend(id, draftCtx());
    const sets = ex.sets || 3;
    const wt = en.wt != null ? en.wt : rc.weight;
    const last = rc.last;
    let h = `<div class="card" data-ex="${esc(id)}">
      <div class="card-top"><div class="ex-name">${esc(ex.name)}</div>${chipHtml(rc, ex)}</div>
      <div class="meta">${esc(scheme(ex))}${ex.warm ? ' · разминка ' + esc(ex.warm) : ''}</div>`;
    if (last) h += `<div class="meta">Прошлый раз ${fmtShort(last.d)}: ${esc(entryStr(ex, last))}</div>`;
    if (rc.text && rc.kind !== 'start') h += `<div class="meta">${esc(rc.text)}</div>`;
    if (ex.type === 'weight') {
      h += `<div class="row"><span class="lbl">Вес, кг</span><div class="stepper">
        <button data-act="wt-minus" aria-label="меньше">−</button>
        <input class="wt" inputmode="decimal" value="${esc(fmtNum(wt))}">
        <button data-act="wt-plus" aria-label="больше">+</button></div></div>`;
    }
    if (ex.warm) h += `<label class="warm"><input type="checkbox" class="wu" ${en.wu ? 'checked' : ''}> Разминка ${esc(ex.warm)} сделана</label>`;
    h += `<div class="sets" style="--n:${Math.min(sets, 5)}">`;
    for (let i = 0; i < sets; i++) {
      const v = en.r && en.r[i] != null ? en.r[i] : '';
      h += `<div><label>${ex.type === 'time' ? 'сек' : 'подход'} ${i + 1}</label><input class="rep ${repClass(ex, v)}" data-i="${i}" inputmode="numeric" placeholder="${ex.min}–${ex.max}" value="${esc(v === '' ? '' : fmtNum(v))}"></div>`;
    }
    h += `</div><div class="card-foot">`;
    if (ex.video) h += `<button class="link" data-act="video">▶ Техника</button>`;
    if (ex.note) h += `<span class="note">${esc(ex.note)}</span>`;
    h += `</div></div>`;
    return h;
  }
  function repClass(ex, v) {
    const n = num(v); if (n == null) return '';
    if (n >= ex.max) return 'hit';
    if (n < ex.min) return 'low';
    return '';
  }
  function entryFor(id) {
    const dr = S.draft;
    if (!dr.e[id]) {
      const ex = P().exercises[id];
      dr.e[id] = { r: [] };
      if (ex && ex.type === 'weight') dr.e[id].wt = recommend(id, draftCtx()).weight;
    }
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
      const item = { x: id, r: trimNulls(en.r.slice(0, ex.sets || 3)) };
      if (ex.type === 'weight') item.wt = en.wt != null ? en.wt : recommend(id, ctx).weight;
      if (en.wu && ex.warm) item.wu = ex.warm;
      e.push(item);
    }
    if (!e.length) { await alertBox('Введи хотя бы один подход'); return; }
    const sess = { id: dr.id || newId(), d: dr.d, w: dr.w, e, t: Date.now() };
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
    haptic('success');
    toast(wasEdit ? 'Изменения сохранены' : 'Тренировка сохранена');
    setTab('log');
  }

  // ───────────────────────── Таймер отдыха ─────────────────────────
  function startTimer() {
    stopTimer();
    const secs = Number(S.settings.rest) || 0; if (secs <= 0) return;
    const end = Date.now() + secs * 1000;
    const el = $('#timer'); el.hidden = false; el.classList.remove('done');
    document.body.classList.add('has-timer');
    const tick = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      if (left > 0) {
        el.innerHTML = `<span>Отдых ${Math.floor(left / 60)}:${pad(left % 60)}</span><button data-act="timer-stop">Стоп</button>`;
      } else {
        clearInterval(S.timer); S.timer = null;
        el.classList.add('done');
        el.innerHTML = `<span>Пора: следующий подход</span><button data-act="timer-stop">OK</button>`;
        haptic('success'); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch { /* */ }
        setTimeout(() => { if (!S.timer) hideTimer(); }, 6000);
      }
    };
    tick(); S.timer = setInterval(tick, 500);
  }
  function stopTimer() { if (S.timer) clearInterval(S.timer); S.timer = null; hideTimer(); }
  function hideTimer() { $('#timer').hidden = true; document.body.classList.remove('has-timer'); }

  // ───────────────────────── Журнал ─────────────────────────
  function renderLog() {
    const ss = sessions().reverse();
    let h = `<div class="toolbar"><button class="btn small" data-act="export">Экспорт в таблицу</button><button class="btn small" data-act="import">Импорт</button></div>`;
    if (!ss.length) h += `<div class="empty">Пока пусто. Сохрани первую тренировку на вкладке «Сегодня» или импортируй журнал из таблицы.</div>`;
    for (const s of ss) {
      const wd = WD[parseYmd(s.d).getDay()];
      h += `<div class="card"><div class="card-top"><div><b>${wd}, ${fmtDate(s.d)}</b> <span class="badge wk-${esc(s.w)}">${esc(s.w)}</span></div>
        <div><button class="icon" data-act="edit" data-id="${esc(s.id)}" aria-label="Изменить">✏️</button><button class="icon" data-act="del" data-id="${esc(s.id)}" aria-label="Удалить">🗑️</button></div></div>`;
      for (const en of s.e) {
        const ex = P().exercises[en.x];
        h += `<div class="logline"><span>${esc(ex ? ex.name : en.x)}${en.wu ? ` <small>· разм. ${esc(en.wu)}</small>` : ''}</span><b>${esc(entryStr(ex, en))}</b></div>`;
      }
      h += `</div>`;
    }
    $('#app').innerHTML = h;
  }
  function findSession(id) { for (const [k, arr] of Object.entries(S.weeks)) { const s = arr.find((x) => x.id === id); if (s) return { s, k }; } return null; }
  async function editSession(id) {
    const f = findSession(id); if (!f) return;
    if (draftHasData() && !S.draft.id && !(await confirmBox('Несохранённая тренировка на вкладке «Сегодня» будет заменена. Продолжить?'))) return;
    const s = f.s; const e = {};
    for (const en of s.e) e[en.x] = { wt: en.wt, r: (en.r || []).slice(), wu: !!en.wu };
    const inW = P().workouts[s.w] || [];
    S.draft = { id: s.id, orig: s.d, d: s.d, w: s.w, e, extra: s.e.map((en) => en.x).filter((x) => !inW.includes(x)) };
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
      const row = [fmtDate(s.d), s.w, ex ? ex.name : en.x, en.wu || '', en.wt != null ? fmtNum(en.wt) : ''];
      for (let i = 0; i < maxSets; i++) row.push(en.r && en.r[i] != null ? fmtNum(en.r[i]) : '');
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
  const normName = (s) => String(s || '').toLowerCase().replace(/[«»"']/g, '').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  function importText(text) {
    const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return { added: 0, skipped: 0, newEx: 0 };
    const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
    const names = {}; for (const [id, ex] of Object.entries(P().exercises)) names[normName(ex.name)] = id;
    let added = 0, skipped = 0, newEx = 0; const touched = new Set();
    for (const line of lines) {
      const c = line.split(sep).map((x) => x.trim().replace(/^"(.*)"$/, '$1'));
      if (/^дата$/i.test(c[0])) continue;
      const d = parseDate(c[0]); const name = c[2];
      if (!d || !name) { skipped++; continue; }
      const w = (c[1] || '').trim().toUpperCase() || '—';
      const reps = [5, 6, 7, 8, 9].map((i) => num(c[i])).filter((_, i) => i < 3 || num(c[5 + i]) != null);
      if (!hasReps(reps)) { skipped++; continue; }
      const wt = num(c[4]);
      let id = names[normName(name)];
      if (!id) {
        id = newId('x');
        P().exercises[id] = { name, type: wt != null ? 'weight' : 'bw', weight: wt, step: 2.5, sets: 3, min: 10, max: 15, warm: '', note: '', video: yt(name) };
        names[normName(name)] = id; newEx++;
      }
      const wk = weekKey(d);
      const arr = (S.weeks[wk] = S.weeks[wk] || []);
      let s = arr.find((x) => x.d === d && x.w === w);
      if (!s) { s = { id: newId(), d, w, e: [], t: Date.now() + added }; arr.push(s); }
      if (s.e.some((x) => x.x === id)) { skipped++; continue; }
      const en = { x: id, r: trimNulls(reps) };
      if (wt != null) en.wt = wt;
      if (c[3]) en.wu = c[3];
      s.e.push(en); added++; touched.add(wk);
    }
    return { added, skipped, newEx, touched: [...touched] };
  }
  function openImport() {
    openModal(`<h3>Импорт журнала</h3>
      <p class="hint">Выдели в таблице строки журнала (можно вместе с заголовком) и вставь сюда. Порядок столбцов: Дата, Тренировка, Упражнение, Разминка, Вес, Подход 1, Подход 2, Подход 3. Повторы, которые уже есть в журнале, пропускаются.</p>
      <textarea id="imp-text" placeholder="02.12.2026	B	Жим от груди (chest press)	20×10	30	15	14	13"></textarea>
      <div class="actions"><button class="btn primary" data-act="do-import">Импортировать</button><button class="btn" data-act="close">Отмена</button></div>`);
  }
  async function doImport() {
    const res = importText($('#imp-text').value);
    if (!res.added) { await alertBox(`Ничего не добавлено. Пропущено строк: ${res.skipped}.`); return; }
    await Promise.all(res.touched.map(saveWeek));
    if (res.newEx) await saveProgram();
    closeModal();
    await alertBox(`Добавлено записей: ${res.added}. Пропущено: ${res.skipped}.${res.newEx ? ` Новых упражнений: ${res.newEx} (они не привязаны к тренировкам, их можно добавить в «Программе»).` : ''}`);
    render();
  }

  // ───────────────────────── Прогресс ─────────────────────────
  function renderProgress() {
    const seen = new Set(); const ids = [];
    for (const w of P().order) for (const id of P().workouts[w] || []) if (!seen.has(id)) { seen.add(id); ids.push(id); }
    for (const id of Object.keys(P().exercises)) if (!seen.has(id) && historyFor(id).length) { seen.add(id); ids.push(id); }
    let h = '';
    let any = false;
    const empty = [];
    for (const id of ids) {
      const ex = P().exercises[id]; if (!ex) continue;
      const hist = historyFor(id);
      const ws = workoutsOf(id);
      if (!hist.length) { empty.push(ex.name); continue; }
      any = true;
      h += `<div class="card"><div class="card-top"><div><div class="ex-name">${esc(ex.name)}</div>
        <div class="meta">${ws.map((w) => `<span class="badge wk-${esc(w)}">${esc(w)}</span>`).join(' ')}</div></div>${chipHtml(recommend(id), ex)}</div>`;
      const last = hist[hist.length - 1];
      if (ex.type === 'weight') {
        const wts = hist.map((x) => x.wt).filter((x) => x != null);
        const start = wts[0], best = Math.max(...wts), lw = last.wt, delta = round2(lw - start);
        h += `<div class="stats">
          <div><b>${fmtNum(start)}</b><span>старт</span></div>
          <div><b>${fmtNum(lw)}</b><span>сейчас</span></div>
          <div><b>${fmtNum(best)}</b><span>лучший</span></div>
          <div class="${delta > 0 ? 'pos' : ''}"><b>${delta > 0 ? '+' : ''}${fmtNum(delta)}</b><span>прирост</span></div>
          <div><b>${hist.length}</b><span>трен.</span></div></div>`;
        h += `<div class="meta" style="margin-top:8px">Последний раз ${fmtShort(last.d)}: ${esc(entryStr(ex, last))}</div>`;
        if (hist.length >= 2) h += chartSvg(hist.filter((x) => x.wt != null).map((x) => ({ d: x.d, v: x.wt })));
      } else {
        const totals = hist.map((x) => x.r.reduce((a, n) => a + (n || 0), 0));
        h += `<div class="meta">Последний раз ${fmtShort(last.d)}: ${esc(entryStr(ex, last))} · лучшая сумма ${Math.max(...totals)}${unitOf(ex)} · тренировок ${hist.length}</div>`;
      }
      h += `</div>`;
    }
    if (!any) h = `<div class="empty">Здесь появятся графики веса, когда в журнале будут записи.</div>`;
    if (any && empty.length) h += `<h2>Ещё без записей</h2><div class="card"><div class="meta">${empty.map(esc).join(' · ')}</div></div>`;
    $('#app').innerHTML = h;
  }
  function chartSvg(pts) {
    const Wd = 320, H = 120, pl = 30, pr = 8, pt = 10, pb = 18;
    const vs = pts.map((p) => p.v); let lo = Math.min(...vs), hi = Math.max(...vs);
    if (hi === lo) { hi += 1; lo -= 1; }
    const x = (i) => pl + (pts.length === 1 ? 0 : (i * (Wd - pl - pr)) / (pts.length - 1));
    const y = (v) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
    const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    return `<svg class="chart" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" role="img" aria-label="График веса">
      <line x1="${pl}" x2="${Wd - pr}" y1="${y(hi)}" y2="${y(hi)}" stroke="currentColor" stroke-opacity=".12"/>
      <line x1="${pl}" x2="${Wd - pr}" y1="${y(lo)}" y2="${y(lo)}" stroke="currentColor" stroke-opacity=".12"/>
      <text x="2" y="${y(hi) + 3}">${fmtNum(hi)}</text><text x="2" y="${y(lo) + 3}">${fmtNum(lo)}</text>
      <polyline points="${line}" fill="none" stroke="var(--btn)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" fill="var(--btn)"/>`).join('')}
      <text x="${pl}" y="${H - 4}">${fmtShort(pts[0].d)}</text><text x="${Wd - pr}" y="${H - 4}" text-anchor="end">${fmtShort(pts[pts.length - 1].d)}</text>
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
    h += `<h2>Настройки</h2><div class="card">
      <div class="grid3">
        <label class="field"><span>Отдых, сек</span><input inputmode="numeric" data-set="rest" value="${esc(st.rest)}"></label>
        <label class="field"><span>Перерыв, дней</span><input inputmode="numeric" data-set="breakDays" value="${esc(st.breakDays)}"></label>
        <label class="field"><span>Снижение, %</span><input inputmode="numeric" data-set="breakPct" value="${esc(st.breakPct)}"></label>
      </div>
      <p class="hint">Если с прошлой тренировки прошло больше указанного числа дней, рекомендованные веса снижаются на этот процент.</p>
      <p class="hint">Данные: ${Store.mode === 'cloud' ? 'облако Telegram (видны на всех твоих устройствах)' : 'только этот браузер (демо-режим, открыто не в Telegram)'}.</p>
      <button class="btn danger wide" data-act="reset-program">Сбросить программу к исходной</button>
    </div>`;
    $('#app').innerHTML = h;
  }

  function exForm(ex, opts) {
    const t = ex.type || 'weight';
    return `<label class="field"><span>Название</span><input id="f-name" value="${esc(ex.name || '')}"></label>
      <label class="field"><span>Тип</span><select id="f-type">
        <option value="weight" ${t === 'weight' ? 'selected' : ''}>Вес + повторы</option>
        <option value="bw" ${t === 'bw' ? 'selected' : ''}>Только повторы</option>
        <option value="time" ${t === 'time' ? 'selected' : ''}>Время, сек</option></select></label>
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
      <label class="field"><span>Разминка (например 20×10)</span><input id="f-warm" value="${esc(ex.warm || '')}"></label>
      <label class="field"><span>Заметка</span><input id="f-note" value="${esc(ex.note || '')}"></label>
      <label class="field"><span>Ссылка на видео</span><input id="f-video" inputmode="url" value="${esc(ex.video || '')}" placeholder="https://youtu.be/…"></label>
      ${opts || ''}`;
  }
  function readForm() {
    const type = $('#f-type').value;
    const sets = Math.max(1, Math.min(10, Math.round(num($('#f-sets').value) || 3)));
    let min = Math.round(num($('#f-min').value) || 10), max = Math.round(num($('#f-max').value) || 15);
    if (min > max) [min, max] = [max, min];
    return {
      name: $('#f-name').value.trim(), type,
      weight: type === 'weight' ? num($('#f-weight').value) : null,
      step: type === 'weight' ? (num($('#f-step').value) || 2.5) : 0,
      sets, min, max,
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
    const others = Object.entries(P().exercises).filter(([id]) => !inW.includes(id));
    const pick = others.length ? `<label class="field"><span>Взять готовое</span><select id="f-pick"><option value="">— новое упражнение —</option>${others.map(([id, ex]) => `<option value="${esc(id)}">${esc(ex.name)}</option>`).join('')}</select></label>` : '';
    openModal(`<h3>Добавить в тренировку ${esc(w)}</h3>${pick}<div id="new-ex-form">${exForm({ type: 'weight', weight: null, step: 2.5, sets: 3, min: 10, max: 15 })}</div>
      <div class="actions"><button class="btn primary" data-act="add-ex-save" data-w="${esc(w)}">Добавить</button><button class="btn" data-act="close">Отмена</button></div>`);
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
    const show = S.tab === 'today' && draftHasData();
    if (IN_TG && tg.MainButton) {
      if (show) { tg.MainButton.setText(S.draft && S.draft.id ? 'Сохранить изменения' : 'Сохранить тренировку'); tg.MainButton.show(); } else tg.MainButton.hide();
      if (ver('6.2')) { try { if (draftHasData()) tg.enableClosingConfirmation(); else tg.disableClosingConfirmation(); } catch { /* */ } }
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
  function setTab(t) { S.tab = t; render(); window.scrollTo(0, 0); }

  // ───────────────────────── События ─────────────────────────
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
        const step = ex.step || 1; const cur = en.wt != null ? en.wt : 0;
        en.wt = Math.max(0, round2(cur + (act === 'wt-plus' ? step : -step)));
        card.querySelector('.wt').value = fmtNum(en.wt);
        haptic('light'); saveDraft(); break;
      }
      case 'video': openLink(P().exercises[exId].video); break;
      case 'save': saveSession(); break;
      case 'timer-stop': stopTimer(); break;
      case 'edit': editSession(el.dataset.id); break;
      case 'del': deleteSession(el.dataset.id); break;
      case 'export': openExport(); break;
      case 'copy-export': { const ok = await copyText(exportText(), $('#exp-text')); toast(ok ? 'Скопировано' : 'Выдели текст и скопируй вручную'); break; }
      case 'import': openImport(); break;
      case 'do-import': doImport(); break;
      case 'close': closeModal(); break;
      case 'edit-ex': openEditEx(el.dataset.id, el.dataset.w); break;
      case 'add-ex': openAddEx(el.dataset.w); break;
      case 'save-ex': {
        const f = readForm(); if (!f.name) { await alertBox('Укажи название'); return; }
        Object.assign(P().exercises[el.dataset.id], f);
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
          id = newId('x'); P().exercises[id] = { ...f, video: f.video || yt(f.name) };
        }
        (P().workouts[w] = P().workouts[w] || []).push(id);
        await saveProgram(); closeModal(); render(); toast('Добавлено'); break;
      }
      case 'reset-program': {
        if (!(await confirmBox('Вернуть исходную программу A/B/C? Журнал не удалится, но твои изменения в упражнениях пропадут.'))) return;
        const keepExtra = {}; // упражнения из импорта, чтобы журнал не потерял названия
        for (const [id, ex] of Object.entries(P().exercises)) if (!DEFAULT_PROGRAM.exercises[id]) keepExtra[id] = ex;
        S.program = clone(DEFAULT_PROGRAM); Object.assign(S.program.exercises, keepExtra);
        await saveProgram(); render(); toast('Программа сброшена'); break;
      }
      default: break;
    }
  });

  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'd-date') return; // обрабатывается в change
    if (t.matches && t.matches('.card[data-ex] .wt')) {
      const id = t.closest('.card').dataset.ex; const en = entryFor(id); en.wt = num(t.value); saveDraft();
    } else if (t.matches && t.matches('.card[data-ex] .rep')) {
      const id = t.closest('.card').dataset.ex; const en = entryFor(id); const i = Number(t.dataset.i);
      en.r[i] = num(t.value); for (let k = 0; k < en.r.length; k++) if (en.r[k] === undefined) en.r[k] = null;
      const ex = P().exercises[id]; t.classList.remove('hit', 'low'); const c = repClass(ex, t.value); if (c) t.classList.add(c);
      saveDraft();
    } else if (t.matches && t.matches('#f-pick')) {
      const f = $('#new-ex-form'); if (f) f.hidden = !!t.value;
    }
  });
  document.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.id === 'd-date') {
      if (!t.value) return;
      S.draft.d = t.value;
      // Пересчитать вес для упражнений, где его ещё не трогали
      for (const [id, en] of Object.entries(S.draft.e)) if (!hasReps(en.r) && P().exercises[id] && P().exercises[id].type === 'weight') delete S.draft.e[id];
      saveDraft(); renderToday();
    } else if (t.matches('.card[data-ex] .wu')) {
      const en = entryFor(t.closest('.card').dataset.ex); en.wu = t.checked; saveDraft();
    } else if (t.matches('.card[data-ex] .rep')) {
      if (num(t.value) != null) startTimer();
    } else if (t.matches('[data-set]')) {
      const k = t.dataset.set; const v = num(t.value);
      if (v == null || v < 0) { t.value = S.settings[k]; return; }
      S.settings[k] = Math.round(v); await saveSettings(); toast('Настройки сохранены');
    } else if (t.id === 'f-pick') {
      const f = $('#new-ex-form'); if (f) f.hidden = !!t.value;
    }
  });

  // ───────────────────────── Запуск ─────────────────────────
  function normalizeProgram(p) {
    if (!p || typeof p !== 'object' || !p.exercises || !p.workouts) return clone(DEFAULT_PROGRAM);
    p.order = Array.isArray(p.order) && p.order.length ? p.order : Object.keys(p.workouts);
    for (const ex of Object.values(p.exercises)) {
      ex.type = ex.type || 'weight'; ex.sets = ex.sets || 3;
      ex.min = ex.min ?? 10; ex.max = ex.max ?? 15; ex.step = ex.step ?? (ex.type === 'weight' ? 2.5 : 0);
    }
    return p;
  }

  async function init() {
    if (tg) {
      try { tg.ready(); tg.expand && tg.expand(); } catch { /* */ }
      if (IN_TG && tg.MainButton) tg.MainButton.onClick(() => saveSession());
      if (IN_TG && ver('6.1') && tg.BackButton) tg.BackButton.onClick(() => closeModal());
    }
    const data = await Store.loadAll();
    const storedProgram = parseJSON(data.program);
    S.program = normalizeProgram(storedProgram);
    S.settings = { ...DEFAULT_SETTINGS, ...(parseJSON(data.settings) || {}) };
    for (const [k, v] of Object.entries(data)) if (isWeekKey(k)) { const arr = parseJSON(v); if (Array.isArray(arr) && arr.length) S.weeks[k] = arr; }
    S.draft = parseJSON(ls.get(MP + 'draft'));
    if (!storedProgram) saveProgram();
    render();
  }

  // Для отладки в консоли браузера
  window.__gym = { S, Store, recommend, importText, exportText, weekKey };
  init();
})();

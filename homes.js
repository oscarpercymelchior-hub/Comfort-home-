/* Comfort Home – personal Home Screens per room (iPad layout). Separate module.
   Hele huis · Woonkamer · Rosa · Ouders · Oscar each get their own Home Screen: choose the cards, their order,
   which devices / sensors / buttons are shown and one of four layouts. Edit mode: Bewerken → drag, add, remove,
   configure → Opslaan, or Herstellen naar standaard. Stored in the Home Assistant profile of the logged-in user
   (frontend user data), so Oscar, Rosa and Ouders each keep their own screens and they survive restarts.
   Without a saved layout the standard screen is used. */
(function () {
  'use strict';
  window.ComfortHomes = function (core) {
    const { S, settings, ic, esc } = core;
    const nl = () => settings.lang === 'nl' || (settings.lang !== 'en' && settings.lang !== 'mc' && /^nl/i.test(navigator.language || ''));
    const L = (en, du) => (nl() ? du : en);
    const T = (v) => (v == null ? '–' : (Math.round(v * 10) / 10).toFixed(1).replace('.', nl() ? ',' : '.') + '°');
    const KEYS = [['house', () => L('Whole house', 'Hele huis'), null], ['woonkamer', () => L('Living room', 'Woonkamer'), 'woon|living|lounge'], ['rosa', () => 'Rosa', 'rosa'], ['ouders', () => L('Parents', 'Ouders'), 'ouder|parent|master'], ['oscar', () => 'Oscar', 'oscar']];
    const LAYOUTS = [['big', () => L('Big temperature', 'Grote temperatuur'), 'climate'], ['compact', () => L('Compact devices', 'Compacte apparaten'), 'grid'], ['extended', () => L('Extended overview', 'Uitgebreid overzicht'), 'list'], ['minimal', () => L('Minimal', 'Minimalistisch'), 'sun']];
    const CARD = {
      clock: { icon: 'clock', name: () => L('Day & date', 'Dag en datum') },
      avg: { icon: 'climate', name: () => L('Average house temperature', 'Gemiddelde huistemperatuur'), house: true },
      rooms4: { icon: 'grid', name: () => L('The 4 rooms', 'De 4 kamers'), house: true },
      temp: { icon: 'climate', name: () => L('Temperature', 'Temperatuur') },
      devices: { icon: 'light', name: () => L('Devices', 'Apparaten'), pick: 'devices' },
      climate: { icon: 'climate', name: () => L('Heating & air con', 'Verwarming en airco') },
      sensors: { icon: 'drop', name: () => L('Sensors', 'Sensoren'), pick: 'sensors' },
      buttons: { icon: 'auto', name: () => L('Buttons', 'Knoppen'), pick: 'buttons' },
      moods: { icon: 'sunmoon', name: () => 'Moods', room: true },
      speaker: { icon: 'speaker', name: () => L('Speaker', 'Speaker') },
      rooms: { icon: 'grid', name: () => L('Rooms', 'Kamers'), house: true },
      weather: { icon: 'sun', name: () => L('Weather', 'Weer') },
      agenda: { icon: 'clock', name: () => L('Calendar', 'Kalender') },
      status: { icon: 'list', name: () => 'Status' }
    };
    const DEF = { house: ['clock', 'weather', 'avg', 'agenda', 'rooms4'], room: ['temp', 'devices', 'moods', 'climate', 'speaker', 'sensors'] };
    let E = null; // edit draft { key, layout, cards }
    let D = null; // drag state

    const labelOf = (key) => { const k = KEYS.find((x) => x[0] === key); return k ? k[1]() : key; };
    function roomFor(key) { const k = KEYS.find((x) => x[0] === key); if (!k || !k[2]) return null; const re = new RegExp(k[2], 'i'); const m = core.model(); const sr = core.screenRooms(m).find((x) => re.test(x.label) || re.test(x.r.name)); return sr ? sr.r : m.rooms.find((r) => re.test(r.name)) || null; }
    const saved = (key) => (((S.ud || {}).homes || {})[key]) || null;
    const defaults = (key) => ({ layout: key === 'house' ? 'big' : 'big', cards: (key === 'house' ? DEF.house : DEF.room).map((t) => ({ t })) });
    const conf = (key) => (E && E.key === key ? E : saved(key) || defaults(key));
    const hasCustom = (key) => !!saved(key);

    /* ---------- card renderers ---------- */
    const m = () => core.model();
    function roomDevs(r) { const mm = m(); const add = (((S.ud || {}).roomAdd || {})[r.id] || []).filter((e) => S.states[e] && r.devs.indexOf(e) < 0); return r.devs.concat(add).filter((e) => mm.kind[e] !== 'climate' && mm.controls.indexOf(e) >= 0); }
    function devList(key, r, c) { if (c.ents && c.ents.length) return c.ents.filter((e) => S.states[e]); return r ? roomDevs(r) : core.keyDevices(m()); }
    function sensorList(r, c) { if (c.ents && c.ents.length) return c.ents.filter((e) => S.states[e]); if (r) return r.temps.concat(r.bins || []).filter((e) => S.states[e]).slice(0, 8); return m().rooms.reduce((a, x) => a.concat(x.bins || []), []).filter((e) => S.states[e] && S.states[e].state === 'on').slice(0, 8); }
    function buttonList(c) { if (c.ents && c.ents.length) return c.ents.filter((e) => S.states[e]); const mm = m(); return mm.controls.filter((e) => mm.kind[e] === 'scene' || mm.kind[e] === 'script').slice(0, 6); }
    const val = (e) => { const s = S.states[e]; return s ? core.stateText(e, s) : '–'; };
    function cardBody(key, r, c, layout) {
      const mm = m(); const t = c.t;
      if (t === 'temp') {
        if (r) { const tv = core.tempOf(core.mainTemp(r)); const h = core.roomHum(r); const cl = r.devs.filter((e) => mm.kind[e] === 'climate'); const on = cl.find((e) => core.isOn(e, S.states[e]));
          return `<div class="hs-temp" style="--tc:${core.tColor(tv)}"><span class="hs-tv num">${tv == null ? '–' : T(tv)}</span><span class="hs-ts">${h != null ? `${ic('drop')}${Math.round(h)}%` : ''}${on ? `<em>${ic('climate')}${esc(core.HVAC[S.states[on].state] || S.states[on].state)}${S.states[on].attributes.temperature != null ? ' → ' + T(+S.states[on].attributes.temperature) : ''}</em>` : cl.length ? `<em>${ic('climate')}${L('Off', 'Uit')}</em>` : ''}</span></div>`; }
        const ht = core.houseTemp(); const out = core.outsideTemp ? core.outsideTemp() : null;
        return `<div class="hs-temp" style="--tc:${core.tColor(ht.v)}"><span class="hs-tv num">${T(ht.v)}</span><span class="hs-ts">${L('Inside', 'Binnen')}${out && out.v != null ? ` · ${L('outside', 'buiten')} ${T(out.v)}` : ''}</span></div>`;
      }
      if (t === 'devices') { const list = devList(key, r, c); return list.length ? `<div class="w-tiles hs-tiles">${list.map((e) => core.tile(e)).join('')}</div>` : `<p class="w-empty">${L('No devices chosen.', 'Geen apparaten gekozen.')}</p>`; }
      if (t === 'climate') { const cl = r ? r.devs.filter((e) => mm.kind[e] === 'climate') : core.acList(mm); return cl.length ? `<div class="hs-cl">${cl.map((e) => (core.isAC(e) ? core.acCard(e, layout === 'compact' || layout === 'minimal' || !r) : core.heaterCard(e))).join('')}</div>` : `<p class="w-empty">${L('No heating or air con here.', 'Geen verwarming of airco hier.')}</p>`; }
      if (t === 'sensors') { const list = sensorList(r, c); return list.length ? `<div class="hs-vals">${list.map((e) => `<div class="hs-val" data-k="hsv-${esc(e)}"><span>${ic(core.devIcon(e, S.states[e]))}${esc(core.nameOf(e))}</span><b class="num">${esc(val(e))}</b></div>`).join('')}</div>` : `<p class="w-empty">${L('No sensors.', 'Geen sensoren.')}</p>`; }
      if (t === 'buttons') { const list = buttonList(c); return `<div class="hs-btns">${list.map((e) => { const k = mm.kind[e]; const run = k === 'scene' || k === 'script'; const on = !run && core.isOn(e, S.states[e]); return `<button class="hs-b${on ? ' on' : ''}" data-act="${run ? 'run' : 'toggle'}" data-eid="${esc(e)}">${ic(core.devIcon(e, S.states[e]))}<span>${esc(core.nameOf(e))}</span></button>`; }).join('')}<button class="hs-b off" data-wact="alloff">${ic('power')}<span>${L('All off', 'Alles uit')}</span></button></div>`; }
      if (t === 'moods') { return r && core.moods() ? core.moods().sectionHTML(r, true) : ''; }
      if (t === 'speaker') { const so = core.sounds && core.sounds(); if (!so) return ''; const sp = r ? so.roomSpeakers(r) : so.nowPlaying().map((x) => x.e); return sp.length ? sp.map((e) => so.speakerCard(e)).join('') : `<p class="w-empty">${L('No speaker here.', 'Geen speaker hier.')}</p>`; }
      if (t === 'rooms') { return core.roomCards(); }
      if (t === 'avg') return core.screenPart(mm, 'avg');
      if (t === 'rooms4') return core.screenPart(mm, 'rooms');
      if (t === 'clock') { const n = new Date(); const loc = nl() ? 'nl-NL' : 'en-GB'; const day = n.toLocaleDateString(loc, { weekday: 'long' }); const date = n.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
        return `<div class="hs-clock"><b class="hs-day">${esc(day.charAt(0).toUpperCase() + day.slice(1))}</b><span class="hs-date">${esc(date)}</span><span class="hs-time num">${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}</span></div>`; }
      if (t === 'weather') { const w = Object.keys(S.states).find((e) => e.startsWith('weather.')); if (!w) return `<p class="w-empty">${L('No weather in Home Assistant.', 'Geen weer in Home Assistant.')}</p>`; const s = S.states[w]; const a = s.attributes;
        return `<div class="hs-wx"><span class="hs-wi">${ic(core.weatherIcon(s.state))}</span><div><b class="num">${a.temperature != null ? T(+a.temperature) : '–'}</b><span>${esc(core.weatherName(s.state))}${a.humidity != null ? ' · ' + Math.round(a.humidity) + '%' : ''}${a.wind_speed != null ? ' · ' + Math.round(a.wind_speed) + ' ' + esc(a.wind_speed_unit || 'km/h') : ''}</span></div></div>`; }
      if (t === 'agenda') { const X = core.extra && core.extra(); if (!X || !X.hasCal || !X.hasCal()) return `<p class="w-empty">${L('No calendar connected for this user.', 'Geen agenda gekoppeld voor deze gebruiker.')}</p>`; const ev = X.upcoming(6);
        return ev.length ? `<div class="w-up">${ev.map((x) => `<div class="w-upi${x.cancelled ? ' x' : ''}" style="--c:${x.color || 'var(--accent)'}"><span class="num">${x.allDay ? L('All day', 'Hele dag') : String(x.s.getHours()).padStart(2, '0') + ':' + String(x.s.getMinutes()).padStart(2, '0')}</span><b>${esc(x.title)}</b>${x.loc ? `<small>${esc(x.loc)}</small>` : ''}</div>`).join('')}</div>` : `<p class="w-empty">${L('Nothing planned.', 'Niets gepland.')}</p>`; }
      if (t === 'status') return core.statusBody(mm);
      return '';
    }
    function pageHTML(key) {
      const r = key === 'house' ? null : roomFor(key); const cf = conf(key); const ed = !!(E && E.key === key);
      const lay = cf.layout || 'big';
      let out = `<div class="hs-bar" data-k="hs-bar"><div><span class="hs-k">Home Screen</span><h1>${esc(labelOf(key))}</h1></div>${ed ? `<div class="hs-eb"><button class="btn" data-wact="hs-cancel">${L('Cancel', 'Annuleren')}</button><button class="btn pri" data-wact="hs-save">${ic('ok')}${L('Save', 'Opslaan')}</button></div>` : `<button class="btn hs-edit" data-wact="hs-edit" data-v="${esc(key)}">${ic('pencil')}${L('Edit', 'Bewerken')}</button>`}</div>`;
      if (key !== 'house' && !r) out += `<p class="w-empty">${L('This room was not found in Home Assistant.', 'Deze kamer is niet gevonden in Home Assistant.')}</p>`;
      if (ed) out += `<div class="hs-lays" data-k="hs-lays"><span>${L('Layout', 'Indeling')}</span>${LAYOUTS.map(([id, nm, icon]) => `<button class="hs-lay${lay === id ? ' on' : ''}" data-wact="hs-layout" data-v="${id}" aria-pressed="${lay === id}">${ic(icon)}<span>${esc(nm())}</span></button>`).join('')}</div>`;
      out += `<div class="hs-grid hs-${esc(lay)}${ed ? ' editing' : ''}" data-k="hs-grid-${esc(key)}">`;
      cf.cards.forEach((c, i) => {
        const def = CARD[c.t]; if (!def || (def.room && !r) || (def.house && r)) return;
        const body = cardBody(key, r, c, lay);
        const tools = ed ? `<div class="hs-tools"><button class="hs-drag" data-hs-drag="${i}" aria-label="${L('Drag', 'Slepen')}">${ic('grid')}</button><button class="hs-tb" data-wact="hs-move" data-v="${i}" data-d="-1" aria-label="${L('Move up', 'Omhoog')}" ${i === 0 ? 'disabled' : ''}>${ic('chev')}</button><button class="hs-tb dn" data-wact="hs-move" data-v="${i}" data-d="1" aria-label="${L('Move down', 'Omlaag')}" ${i === cf.cards.length - 1 ? 'disabled' : ''}>${ic('chev')}</button>${def.pick ? `<button class="hs-tb" data-wact="hs-config" data-v="${i}" aria-label="${L('Choose', 'Kiezen')}">${ic('settings')}</button>` : ''}<button class="hs-tb x" data-wact="hs-remove" data-v="${i}" aria-label="${L('Remove', 'Verwijderen')}">${ic('x')}</button></div>` : '';
        out += `<section class="w-panel hs-card hs-c-${esc(c.t)}${c.t === 'temp' ? ' hs-hero' : ''}" data-k="hs-${esc(key)}-${i}-${esc(c.t)}" data-hs-i="${i}">${tools}<div class="w-ph"><h2>${esc(def.name())}</h2></div>${body}</section>`;
      });
      out += `</div>`;
      if (ed) out += `<div class="hs-foot"><button class="btn hs-add" data-wact="hs-add">${ic('plus')}${L('Add card', 'Kaart toevoegen')}</button><button class="btn" data-wact="hs-reset">${ic('refresh')}${L('Reset to standard', 'Herstellen naar standaard')}</button></div>`;
      return out;
    }
    /* ---------- sheets: add a card / choose what a card shows ---------- */
    function sheet(name) {
      if (!E) return '';
      const r = E.key === 'house' ? null : roomFor(E.key);
      const head = (title, icon) => `<div class="scrim" data-act="close-sheet" data-k="scrim"></div><div class="sheet hs-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-k="sheet-${esc(name)}"><div class="grab"></div><div class="sh"><span class="dico" style="background:var(--accent-soft);color:var(--accent)">${ic(icon)}</span><div class="t"><b>${esc(title)}</b><span>${esc(labelOf(E.key))}</span></div><button class="star" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div><div class="m-form">`;
      if (name === '__whsadd') {
        const list = Object.keys(CARD).filter((t) => !(CARD[t].room && !r) && !(CARD[t].house && r));
        return head(L('Add card', 'Kaart toevoegen'), 'plus') + `<div class="hs-catalog">${list.map((t) => `<button class="hs-cat" data-wact="hs-addcard" data-v="${t}">${ic(CARD[t].icon)}<span>${esc(CARD[t].name())}</span>${E.cards.some((c) => c.t === t) ? `<small>${L('already on screen', 'staat er al')}</small>` : ''}</button>`).join('')}</div></div></div>`;
      }
      if (name === '__whscfg' && E.cfg != null) {
        const c = E.cards[E.cfg]; if (!c) return ''; const mm = m(); const kind = CARD[c.t].pick;
        const cur = kind === 'devices' ? devList(E.key, r, c) : kind === 'sensors' ? sensorList(r, c) : buttonList(c);
        let cand = kind === 'devices' ? mm.controls.filter((e) => mm.kind[e] !== 'climate' && mm.kind[e] !== 'scene' && mm.kind[e] !== 'script') : kind === 'sensors' ? Object.keys(S.states).filter((e) => /^(sensor|binary_sensor)\./.test(e) && !core.isJunkT(e)) : mm.controls.filter((e) => ['scene', 'script', 'light', 'switch', 'plug', 'fan'].indexOf(mm.kind[e]) >= 0);
        const q = (E.q || '').toLowerCase(); cand = cand.filter((e) => !q || (core.nameOf(e) + ' ' + e).toLowerCase().indexOf(q) >= 0);
        const inRoom = (e) => r && core.roomOfEid(e) && core.roomOfEid(e).id === r.id;
        cand.sort((a, b) => (cur.indexOf(a) >= 0 ? 0 : 1) - (cur.indexOf(b) >= 0 ? 0 : 1) || (inRoom(a) ? 0 : 1) - (inRoom(b) ? 0 : 1) || core.nameOf(a).localeCompare(core.nameOf(b)));
        return head(L('Choose: ', 'Kiezen: ') + CARD[c.t].name(), CARD[c.t].icon) + `<label class="m-row"><input type="text" data-win="hs-q" value="${esc(E.q || '')}" placeholder="${L('Search…', 'Zoeken…')}" autocomplete="off"></label>
<div class="w-alist2">${cand.slice(0, 120).map((e) => { const on = cur.indexOf(e) >= 0; const rr = core.roomOfEid(e); return `<button class="w-arow${on ? ' on' : ''}" data-wact="hs-pick" data-eid="${esc(e)}" data-k="hsp-${esc(e)}" aria-pressed="${on}"><span class="w-si">${ic(core.devIcon(e, S.states[e]))}</span><span class="w-sl">${esc(core.nameOf(e))}<small>${esc(rr ? rr.name : e)}</small></span><span class="w-ack">${ic(on ? 'ok' : 'plus')}</span></button>`; }).join('')}</div>
<div class="m-btns"><button class="btn" data-wact="hs-pick-default">${L('Automatic', 'Automatisch')}</button><button class="btn pri" data-act="close-sheet">${L('Done', 'Klaar')}</button></div></div></div>`;
      }
      return '';
    }
    /* ---------- actions ---------- */
    const clone = (x) => JSON.parse(JSON.stringify(x));
    function onAct(a, el) {
      if (a === 'hs-edit') { const key = el.dataset.v; E = Object.assign({ key }, clone(conf(key))); core.schedule(true); return true; }
      if (!E) return false;
      const i = +el.dataset.v;
      if (a === 'hs-cancel') { E = null; core.schedule(true); return true; }
      if (a === 'hs-save') { S.ud.homes = Object.assign({}, S.ud.homes || {}); S.ud.homes[E.key] = { layout: E.layout, cards: E.cards }; E = null; core.saveUD(); core.toast(L('Home Screen saved', 'Home Screen opgeslagen'), 'ok'); return true; }
      if (a === 'hs-reset') { if (!window.confirm(L('Back to the standard Home Screen for this room?', 'Terug naar de standaard Home Screen voor deze kamer?'))) return true; S.ud.homes = Object.assign({}, S.ud.homes || {}); delete S.ud.homes[E.key]; E = null; core.saveUD(); core.toast(L('Standard restored', 'Standaard hersteld'), 'ok'); return true; }
      if (a === 'hs-layout') { E.layout = el.dataset.v; core.schedule(true); return true; }
      if (a === 'hs-move') { const j = i + +el.dataset.d; if (j < 0 || j >= E.cards.length) return true; const c = E.cards.splice(i, 1)[0]; E.cards.splice(j, 0, c); core.schedule(true); return true; }
      if (a === 'hs-remove') { E.cards.splice(i, 1); core.schedule(true); return true; }
      if (a === 'hs-add') { core.openSheet('__whsadd'); return true; }
      if (a === 'hs-addcard') { E.cards.push({ t: el.dataset.v }); core.closeSheet(); core.toast(L('Card added at the bottom', 'Kaart onderaan toegevoegd'), 'ok'); return true; }
      if (a === 'hs-config') { E.cfg = i; E.q = ''; core.openSheet('__whscfg'); return true; }
      if (a === 'hs-pick') { const c = E.cards[E.cfg]; if (!c) return true; const r = E.key === 'house' ? null : roomFor(E.key); const kind = CARD[c.t].pick;
        const cur = (c.ents && c.ents.length ? c.ents : kind === 'devices' ? devList(E.key, r, c) : kind === 'sensors' ? sensorList(r, c) : buttonList(c)).slice();
        const e = el.dataset.eid; const k = cur.indexOf(e); if (k >= 0) cur.splice(k, 1); else cur.push(e); c.ents = cur; core.schedule(true); return true; }
      if (a === 'hs-pick-default') { const c = E.cards[E.cfg]; if (c) delete c.ents; core.closeSheet(); return true; }
      return false;
    }
    function onInput(k, el) { if (k === 'hs-q' && E) { E.q = el.value; core.schedule(true); return true; } return false; }
    /* ---------- drag to reorder (touch + mouse; works on Safari 12) ---------- */
    function cardAt(x, y) { const els = document.elementFromPoint(x, y); const c = els && els.closest && els.closest('.hs-grid.editing [data-hs-i]'); return c ? +c.getAttribute('data-hs-i') : null; }
    function dragStart(ev) {
      const h = ev.target.closest && ev.target.closest('[data-hs-drag]'); if (!h || !E) return;
      if (ev.cancelable) ev.preventDefault();
      D = { from: +h.getAttribute('data-hs-drag'), over: null, el: h.closest('[data-hs-i]') }; if (D.el) D.el.classList.add('dragging');
    }
    function dragMove(ev) {
      if (!D) return; if (ev.cancelable) ev.preventDefault(); const p = ev.touches ? ev.touches[0] : ev;
      const over = cardAt(p.clientX, p.clientY); document.querySelectorAll('.hs-grid .drop').forEach((x) => x.classList.remove('drop'));
      if (over != null && over !== D.from) { D.over = over; const t = document.querySelector('.hs-grid [data-hs-i="' + over + '"]'); if (t) t.classList.add('drop'); }
    }
    function dragEnd() {
      if (!D) return; const d = D; D = null; document.querySelectorAll('.hs-grid .drop,.hs-grid .dragging').forEach((x) => { x.classList.remove('drop'); x.classList.remove('dragging'); });
      if (E && d.over != null && d.over !== d.from) { const c = E.cards.splice(d.from, 1)[0]; E.cards.splice(d.over, 0, c); core.schedule(true); }
    }
    document.addEventListener('touchstart', dragStart, { passive: false }); document.addEventListener('mousedown', dragStart);
    document.addEventListener('touchmove', dragMove, { passive: false }); document.addEventListener('mousemove', dragMove);
    document.addEventListener('touchend', dragEnd); document.addEventListener('touchcancel', dragEnd); document.addEventListener('mouseup', dragEnd);
    /* ---------- settings section ---------- */
    function settingsHTML(startValue) {
      return `<section class="w-panel" data-k="w-homes"><div class="w-ph"><h2>${L('Customise Home Screen', 'Home Screen aanpassen')}</h2></div>
<p class="w-note" style="margin-top:0">${L('Each room has its own Home Screen. It is saved in your own Home Assistant profile, so every user keeps their own screens.', 'Iedere ruimte heeft een eigen Home Screen. Die wordt in je eigen Home Assistant-profiel bewaard, dus iedere gebruiker houdt zijn eigen schermen.')}</p>
<div class="hs-list">${KEYS.map(([k, nm]) => { const custom = hasCustom(k); const home = startValue === 'home:' + k; return `<div class="hs-li" data-k="hsl-${k}"><div class="hs-lt"><b>${esc(nm())}</b><span>${custom ? L('Own layout', 'Eigen indeling') + ' · ' + esc((LAYOUTS.find((x) => x[0] === (saved(k).layout || 'big')) || LAYOUTS[0])[1]()) : L('Standard', 'Standaard')}${home ? ' · <em>' + L('homepage', 'homepage') + '</em>' : ''}</span></div><button class="btn" data-wact="hs-open" data-v="${k}">${ic('pencil')}${L('Edit', 'Bewerken')}</button><button class="btn${home ? ' pri' : ''}" data-wact="hs-home" data-v="${k}" ${home ? 'disabled' : ''}>${ic('home')}${home ? L('Homepage', 'Homepage') : L('Set as homepage', 'Als homepage')}</button></div>`; }).join('')}</div></section>`;
    }
    return { pageHTML, sheet, onAct, onInput, settingsHTML, KEYS, labelOf, editing: () => E, startEdit: (key) => { E = Object.assign({ key }, clone(conf(key))); } };
  };
})();

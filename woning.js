/* Comfort Home – "Woning" page (iPad layout), a nicer version of the original Home Assistant dashboard "Woning".
   The original dashboard is only READ (lovelace/config, url_path "dashboard-woning"); it is never changed.
   Changes to the original show up here automatically. The page can only be chosen as homepage. */
(function () {
  'use strict';
  window.ComfortWoning = function (core) {
    const { S, settings, ic, esc } = core;
    const nl = () => settings.lang === 'nl' || (settings.lang !== 'en' && settings.lang !== 'mc' && /^nl/i.test(navigator.language || ''));
    const L = (en, du) => (nl() ? du : en);
    const DASH = 'dashboard-woning';
    const WN = { cfg: null, at: 0, busy: false, err: '', fc: {}, fcAt: {} };
    try { const c = JSON.parse(localStorage.getItem('ch.woning') || 'null'); if (c && c.cfg) { WN.cfg = c.cfg; } } catch (e) { /* ignore */ }

    function load() {
      if (WN.busy || !core.ws || S.conn !== 'connected' || Date.now() - WN.at < 120000) return;
      WN.busy = true; WN.at = Date.now();
      core.ws({ type: 'lovelace/config', url_path: DASH }, 15000).then((c) => { WN.cfg = c; WN.err = ''; WN.busy = false; try { localStorage.setItem('ch.woning', JSON.stringify({ cfg: c })); } catch (e) { /* full */ } core.schedule(true); })
        .catch((e) => { WN.busy = false; WN.err = e && e.message ? e.message : String(e); core.schedule(true); });
    }
    function forecast(eid) {
      if (!core.ws || S.conn !== 'connected' || Date.now() - (WN.fcAt[eid] || 0) < 1800e3) return WN.fc[eid] || null;
      WN.fcAt[eid] = Date.now();
      core.ws({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type: 'daily' }, target: { entity_id: eid }, return_response: true }, 15000)
        .then((r) => { const f = (((r || {}).response || {})[eid] || {}).forecast || []; WN.fc[eid] = f.slice(0, 6); core.schedule(true); }).catch(() => { /* weather card shows current only */ });
      return WN.fc[eid] || null;
    }

    /* ---------- the original sections, turned into nicer cards ---------- */
    const dom = (e) => e.split('.')[0];
    const unit = (e) => ((S.states[e] || {}).attributes || {}).unit_of_measurement || '';
    const dclass = (e) => ((S.states[e] || {}).attributes || {}).device_class || '';
    const isTemp = (e) => dom(e) === 'sensor' && (dclass(e) === 'temperature' || /°/.test(unit(e)));
    const isHum = (e) => dom(e) === 'sensor' && (dclass(e) === 'humidity' || (unit(e) === '%' && /vocht|humid/i.test(e)));
    const num = (e) => { const v = parseFloat((S.states[e] || {}).state); return isNaN(v) ? null : v; };
    const fmt = (v, d) => (v == null ? '–' : v.toFixed(d).replace('.', nl() ? ',' : '.'));
    function sections() {
      const v = WN.cfg && WN.cfg.views && WN.cfg.views[0]; if (!v) return [];
      const out = []; const add = (title, cards) => { const ents = []; const extra = []; cards.forEach((c) => { if (c.type === 'tile' && c.entity && S.states[c.entity]) ents.push(c.entity); else if (c.type === 'weather-forecast' && c.entity && S.states[c.entity]) extra.push(c); else if (c.type === 'heading') { /* title */ } else if (c.entity && S.states[c.entity]) ents.push(c.entity); }); if (ents.length || extra.length) out.push({ title, ents, extra }); };
      (v.sections || []).forEach((sec) => { const cards = sec.cards || []; const h = cards.find((c) => c.type === 'heading'); add(h && h.heading && !/^nieuwe sectie$|^new section$/i.test(h.heading) ? h.heading : '', cards); });
      if ((v.cards || []).length) add('', v.cards);
      // give untitled sections a sensible name from their content
      out.forEach((s) => { if (!s.title) { const d = s.ents.map(dom); s.title = d.every((x) => x === 'climate' || x === 'sensor') && d.indexOf('climate') >= 0 ? L('Heating', 'Verwarming') : L('More', 'Overig'); } });
      return out;
    }
    function bgUrl() { const v = WN.cfg && WN.cfg.views && WN.cfg.views[0]; const id = (((v || {}).background || {}).image || {}).media_content_id || ''; const m = /image_upload\/([a-f0-9]+)/.exec(id); return m ? '/api/image/serve/' + m[1] + '/512x512' : ''; }
    function roomTemps(ents) {
      const rooms = {}; const order = [];
      ents.forEach((e) => { const r = core.roomOfEid(e); const k = r ? r.id : e; if (!rooms[k]) { rooms[k] = { name: r ? r.name : core.nameOf(e), t: null, h: null }; order.push(k); } if (isTemp(e)) rooms[k].t = e; else if (isHum(e)) rooms[k].h = e; else rooms[k].o = e; });
      return `<div class="wn-rooms">${order.map((k) => { const r = rooms[k]; const t = r.t ? num(r.t) : null; const h = r.h ? num(r.h) : null; const ok = (r.t && core.avail(S.states[r.t])) || (r.h && core.avail(S.states[r.h]));
        return `<div class="wn-room${ok ? '' : ' na'}" style="--tc:${core.tColor(t)}" data-k="wnr-${esc(k)}"><span class="wn-rn">${esc(r.name)}</span><span class="wn-rt num">${fmt(t, 1)}<small>°</small></span>${h != null ? `<span class="wn-rh">${ic('drop')}<b class="num">${fmt(h, 0)}%</b><i style="width:${Math.max(0, Math.min(100, h))}%"></i></span>` : ''}</div>`; }).join('')}</div>`;
    }
    function weatherCard(c) {
      const e = c.entity; const s = S.states[e]; const a = (s || {}).attributes || {}; const f = forecast(e) || [];
      const dn = (d) => new Date(d).toLocaleDateString(nl() ? 'nl-NL' : 'en-GB', { weekday: 'short' });
      return `<div class="wn-wx" data-k="wnwx-${esc(e)}"><div class="wn-wnow"><span class="wn-wi">${ic(core.weatherIcon ? core.weatherIcon(s.state) : 'sun')}</span><div><span class="wn-wt num">${fmt(a.temperature != null ? +a.temperature : null, 1)}<small>°</small></span><span class="wn-wc">${esc(core.weatherName ? core.weatherName(s.state) : s.state)}${a.humidity != null ? ` · ${ic('drop')}${Math.round(a.humidity)}%` : ''}${a.wind_speed != null ? ` · ${ic('wind')}${Math.round(a.wind_speed)} ${esc(a.wind_speed_unit || 'km/h')}` : ''}</span></div></div>
${f.length ? `<div class="wn-fc">${f.map((d) => `<div class="wn-fd"><span>${esc(dn(d.datetime))}</span>${ic(core.weatherIcon ? core.weatherIcon(d.condition) : 'sun')}<b class="num">${Math.round(d.temperature)}°</b><small class="num">${d.templow != null ? Math.round(d.templow) + '°' : ''}</small>${d.precipitation ? `<em class="num">${fmt(+d.precipitation, 1)} mm</em>` : ''}</div>`).join('')}</div>` : ''}</div>`;
    }
    function sectionHTML(sec, i) {
      const d = sec.ents.map(dom); let body = '';
      sec.extra.forEach((c) => { body += weatherCard(c); });
      const sensors = sec.ents.filter((e) => isTemp(e) || isHum(e));
      if (sensors.length && sensors.length === sec.ents.length) body += roomTemps(sensors);
      else {
        const cl = sec.ents.filter((e) => dom(e) === 'climate'); const rest = sec.ents.filter((e) => dom(e) !== 'climate');
        if (cl.length) body += `<div class="wn-cl">${cl.map((e) => (core.isAC(e) ? core.acCard(e, cl.length > 2) : core.heaterCard(e))).join('')}</div>`;
        const tiles = rest.filter((e) => dom(e) !== 'sensor'); const vals = rest.filter((e) => dom(e) === 'sensor');
        if (tiles.length) body += `<div class="w-tiles">${tiles.map((e) => core.tile(e)).join('')}</div>`;
        if (vals.length) body += `<div class="wn-vals">${vals.map((e) => `<div class="wn-val" data-k="wnv-${esc(e)}"><span>${esc(core.nameOf(e))}</span><b class="num">${esc(core.stateText(e, S.states[e]))}</b></div>`).join('')}</div>`;
      }
      const on = sec.ents.filter((e) => ['switch', 'light'].indexOf(dom(e)) >= 0 && core.isOn(e, S.states[e])).length;
      const extra = on ? `<span class="wn-on">${on} ${L('on', 'aan')}</span>` : '';
      return core.panel(sec.title, body, 'wn-sec wn-s' + i + ((d.length >= 2 && d.every((x) => x === 'climate')) || (!d.length && sec.extra.length) ? ' wn-wide' : ''), extra);
    }
    function pageHTML() {
      load();
      const secs = sections(); const bg = bgUrl();
      const now = new Date(); const greet = now.getHours() < 6 ? L('Good night', 'Goedenacht') : now.getHours() < 12 ? L('Good morning', 'Goedemorgen') : now.getHours() < 18 ? L('Good afternoon', 'Goedemiddag') : L('Good evening', 'Goedenavond');
      const allLights = secs.reduce((a, s) => a.concat(s.ents.filter((e) => ['switch', 'light'].indexOf(dom(e)) >= 0 && S.states[e])), []);
      const onN = allLights.filter((e) => core.isOn(e, S.states[e])).length;
      let out = `<section class="wn-hero" data-k="wn-hero">${bg ? `<i class="wn-bg" style="background-image:url('${esc(bg)}')"></i>` : ''}<div class="wn-ht"><span class="wn-g">${esc(greet)}</span><h1>${L('Home', 'Woning')}</h1><span class="wn-sub">${onN ? L(`${onN} of ${allLights.length} lights on`, `${onN} van ${allLights.length} lampen aan`) : L('All lights off', 'Alle lampen uit')}</span></div></section>`;
      if (!secs.length) out += `<p class="w-empty">${WN.err ? esc(L('Could not read the dashboard "Woning": ', 'Kon het dashboard "Woning" niet lezen: ') + WN.err) : L('Loading the dashboard "Woning"…', 'Dashboard "Woning" laden…')}</p>`;
      out += `<div class="wn-grid">${secs.map(sectionHTML).join('')}</div>`;
      return out;
    }
    return { pageHTML, load };
  };
})();

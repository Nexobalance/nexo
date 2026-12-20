// =============================================================
//  QUÓRUM · datos
//  Con Supabase configurado habla con el servidor (funciones q_*).
//  Sin él (o con ?demo en la dirección) funciona en modo demo,
//  con datos de ejemplo guardados solo en este navegador.
// =============================================================
(function () {
  const cfg = window.NEXO_CONFIG || {};
  const wantDemo = /[?&]demo\b/.test(location.search);
  const real = !wantDemo && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase;

  // ---------------------------------------------------------------
  //  SERVIDOR (Supabase)
  // ---------------------------------------------------------------
  function server() {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    const rpc = async (fn, args = {}) => ok(await sb.rpc(fn, args));
    return {
      demo: false,
      async session() { const { data } = await sb.auth.getSession(); return data.session?.user || null; },
      onAuth(cb) { sb.auth.onAuthStateChange((ev, s) => cb(ev, s?.user || null)); },
      async signUp(email, password) {
        const r = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }));
        return { needsConfirm: !r.session };
      },
      async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
      async signOut() { await sb.auth.signOut(); },
      async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async setPassword(password) { ok(await sb.auth.updateUser({ password })); },
      me: () => rpc('q_me'),
      saveProfile: p => rpc('q_save_profile', { p_name: p.name, p_city: p.city, p_zone: p.zone, p_sports: p.sports }),
      deleteMe: () => rpc('q_delete_me'),
      plans: () => rpc('q_list_plans'),
      plan: id => rpc('q_get_plan', { p_id: id }),
      createPlan: x => rpc('q_create_plan', { p_sport: x.sport, p_starts_at: x.starts_at, p_duration: x.duration_min, p_place: x.place, p_city: x.city, p_slots: x.slots, p_level: x.level, p_note: x.note, p_venue: x.venue_id }),
      join: id => rpc('q_join', { p_id: id }),
      leave: id => rpc('q_leave', { p_id: id }),
      cancel: id => rpc('q_cancel', { p_id: id }),
      hostCode: id => rpc('q_host_code', { p_id: id }),
      checkin: (id, code) => rpc('q_checkin', { p_id: id, p_code: code }),
      venues: city => rpc('q_list_venues', { p_city: city }),
      perk: id => rpc('q_perk', { p_id: id }),
      myVenues: () => rpc('q_my_venues'),
      redeem: code => rpc('q_redeem', { p_code: code }),
      surprise: () => rpc('q_surprise'),
      adminVenues: () => rpc('q_admin_venues'),
      adminSaveVenue: v => rpc('q_admin_save_venue', { p_id: v.id || null, p_name: v.name, p_city: v.city, p_address: v.address, p_offer: v.offer, p_discount: v.discount, p_owner_email: v.owner_email || '', p_active: v.active !== false }),
      adminCreateSurprise: x => rpc('q_admin_create_surprise', { p_city: x.city, p_starts_at: x.starts_at, p_slots: x.slots, p_zone: x.zone, p_intensity: x.intensity, p_hours: x.hours, p_price_max: x.price_max, p_hint: x.hint, p_reveal_at: x.reveal_at, p_title: x.title, p_sport: x.sport, p_place: x.place, p_note: x.note, p_venue: x.venue_id || null })
    };
  }

  // ---------------------------------------------------------------
  //  MODO DEMO (sin servidor)
  // ---------------------------------------------------------------
  function demo() {
    const KEY = 'quorum-demo-v1';
    const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));
    const uid = () => Math.random().toString(36).slice(2, 10);
    const fail = m => { throw new Error(m); };
    const PEOPLE = { lucia: ['Lucía', 24, 0], carmen: ['Carmen', 5, 1], irene: ['Irene', 0, 0], marcos: ['Marcos', 10, 1], hugo: ['Hugo', 8, 0], diego: ['Diego', 31, 1], alvaro: ['Álvaro', 14, 2], sara: ['Sara', 6, 0], pablo: ['Pablo', 3, 1] };
    const at = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d; };
    const nextDow = (dow, h) => { const d = new Date(); d.setDate(d.getDate() + (((dow - d.getDay() + 7) % 7) || 7)); d.setHours(h, 0, 0, 0); return d; };
    function seed() {
      let today = at(0, 19, 30); if (today < Date.now() + 40 * 60e3) today = at(1, 19, 30);
      const sat = nextDow(6, 10), fri = new Date(sat); fri.setDate(fri.getDate() - 1); fri.setHours(20, 0, 0, 0);
      const P = (id, host, sport, when, dur, place, slots, level, note, people, venue) => ({ id, host, sport, starts_at: when.toISOString(), duration_min: dur, place, city: 'Madrid', slots, level, note, venue_id: venue, status: 'open', surprise: false, code: '123456', people: people.map(u => ({ u, checked: null })) });
      return {
        user: null, accounts: {}, profiles: {}, strikes: [], perks: [],
        venues: [
          { id: 'v1', name: 'La Tostadora', city: 'Madrid', address: 'C/ Ponzano 5, Chamberí', offer: 'Café y tostada', discount: 15, owner: '@me', active: true },
          { id: 'v2', name: 'Bar Ponzano', city: 'Madrid', address: 'C/ Ponzano 30, Chamberí', offer: 'Caña y tapa', discount: 10, owner: null, active: true },
          { id: 'v3', name: 'Kiosko del Río', city: 'Madrid', address: 'Puente de Toledo, Madrid Río', offer: 'Brunch', discount: 20, owner: null, active: true }],
        plans: [
          P('p1', 'lucia', 'Running', today, 60, 'Canal de Isabel II, Chamberí', 8, 1, 'Rodaje de 6 km a 5:45 el kilómetro. Salimos puntuales.', ['lucia', 'carmen', 'irene', 'marcos', 'hugo', 'diego'], 'v1'),
          P('p2', 'diego', 'Pádel', at(1, 19), 90, 'Club Canal, pista 4', 4, 2, 'Partido igualado, nivel 4.ª. La pista está reservada.', ['diego', 'hugo'], 'v2'),
          P('p3', 'marcos', 'Fútbol 7', at(2, 21), 60, 'Polideportivo Vallehermoso', 14, null, 'Pachanga de los miércoles. Trae camiseta clara y oscura.', ['marcos', 'pablo', 'alvaro', 'diego', 'hugo', 'carmen', 'lucia', 'sara', 'irene'], null),
          P('p4', 'alvaro', 'Escalada', at(3, 18, 30), 120, 'Sputnik Climbing, Las Rozas', 5, 1, 'Bloque. Hay pies de gato de alquiler.', ['alvaro', 'sara'], null),
          P('p5', 'carmen', 'Yoga', nextDow(0, 10), 60, 'Parque del Retiro, junto al Palacio de Cristal', 12, 0, 'Trae esterilla. Para todos los niveles.', ['carmen', 'irene', 'lucia'], 'v3'),
          { ...P('ps', 'lucia', 'Plan sorpresa', sat, 120, 'Se desvela antes del plan', 12, null, '', ['lucia', 'alvaro', 'carmen', 'diego', 'irene', 'marcos', 'hugo'], 'v3'), surprise: true }],
        surprises: [{ plan_id: 'ps', zone: 'Centro', intensity: 2, hours: 2, price_max: 12, hint: 'Vas a acabar con los pies mojados y desayunando.', reveal_at: fri.toISOString(), min_reliability: 85,
          title: 'Paddle surf en Madrid Río y brunch', real_sport: 'Paddle surf', real_place: 'Madrid Río, embarcadero del Puente de Toledo', real_note: 'Tablas, chaleco y monitor incluidos. 12 € con el brunch. Trae ropa que se pueda mojar.', revealed: false }],
        redeemed: 23
      };
    }
    let db; try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
    const me = () => db.user;
    const nameOf = u => u === me() ? db.profiles[u]?.name : (PEOPLE[u]?.[0] || db.profiles[u]?.name || 'Alguien');
    const ended = p => Date.now() > new Date(p.starts_at).getTime() + p.duration_min * 60e3;
    function rel(u) {
      if (u !== me()) { const x = PEOPLE[u]; if (!x) return null; return x[1] + x[2] ? Math.round(x[1] * 100 / (x[1] + x[2])) : null; }
      const a = db.plans.filter(p => p.status === 'open' && p.people.some(x => x.u === u && x.checked)).length, f = db.strikes.filter(s => s.u === u).length;
      return a + f ? Math.round(a * 100 / (a + f)) : null;
    }
    function settle() {
      db.plans.forEach(p => { if (p.settled || p.status !== 'open' || Date.now() < new Date(p.starts_at).getTime() + (p.duration_min + 180) * 60e3) return;
        if (p.people.some(x => x.checked)) p.people.filter(x => !x.checked && x.u === me()).forEach(() => db.strikes.push({ u: me(), plan: p.id, kind: 'no_show' }));
        p.settled = true; });
    }
    const venueOf = p => { const v = db.venues.find(x => x.id === p.venue_id); return v ? { id: v.id, name: v.name, address: v.address, offer: v.offer, discount: v.discount } : null; };
    const pj = p => ({ id: p.id, host: p.host, host_name: nameOf(p.host), sport: p.sport, starts_at: p.starts_at, duration_min: p.duration_min, place: p.place, city: p.city, slots: p.slots, level: p.level,
      note: p.note, status: p.status, surprise: p.surprise, people: p.people.length, mine: p.people.some(x => x.u === me()), hosting: p.host === me(), checked: p.people.some(x => x.u === me() && x.checked), venue: venueOf(p) });
    const find = id => db.plans.find(p => p.id === id) || fail('Este plan ya no existe');
    const sur = id => db.surprises.find(s => s.plan_id === id);
    const prof = () => db.profiles[me()];
    let authCb = () => {};
    return {
      demo: true,
      async session() { return me() ? { id: me(), email: db.accounts[me()]?.email } : null; },
      onAuth(cb) { authCb = cb; },
      async signUp(email, password) {
        await wait(); email = email.trim().toLowerCase();
        if (Object.values(db.accounts).some(a => a.email === email)) fail('User already registered');
        const id = 'u-' + uid(); db.accounts[id] = { email, password }; db.user = id; save(); authCb('SIGNED_IN', { id }); return { needsConfirm: false };
      },
      async signIn(email, password) {
        await wait(); const e = Object.entries(db.accounts).find(([, a]) => a.email === email.trim().toLowerCase() && a.password === password);
        if (!e) fail('Invalid login credentials'); db.user = e[0]; save(); authCb('SIGNED_IN', { id: e[0] });
      },
      async signOut() { db.user = null; save(); authCb('SIGNED_OUT', null); },
      async resetPassword() { await wait(); },
      async setPassword() { await wait(); },
      async me() {
        await wait(60); if (!me() || !prof()) return null; settle(); save();
        const mine = db.plans.filter(p => p.status === 'open' && p.people.some(x => x.u === me() && x.checked));
        const met = new Set(mine.flatMap(p => p.people.filter(x => x.u !== me()).map(x => x.u)));
        return { id: me(), ...prof(), reliability: rel(me()), attended: mine.length, strikes: db.strikes.filter(s => s.u === me()).length, streak: mine.length ? 1 : 0, people: met.size, is_admin: true, venues: 1 };
      },
      async saveProfile(p) { await wait(); if (!p.sports?.length) fail('Elige al menos un deporte'); db.profiles[me()] = { name: p.name.trim(), city: p.city.trim(), zone: (p.zone || '').trim(), sports: p.sports }; save(); },
      async deleteMe() { await wait(); delete db.accounts[me()]; delete db.profiles[me()]; db.plans.forEach(p => { p.people = p.people.filter(x => x.u !== me()); }); db.user = null; save(); authCb('SIGNED_OUT', null); },
      async plans() {
        await wait(); settle(); save(); const c = (prof()?.city || '').toLowerCase();
        return db.plans.filter(p => (p.status === 'open' && !p.surprise && p.city.toLowerCase() === c && !ended(p)) || (p.people.some(x => x.u === me()) && Date.now() - new Date(p.starts_at) < 2 * 864e5 && (!p.surprise || sur(p.id)?.revealed)))
          .sort((a, b) => a.starts_at < b.starts_at ? -1 : 1).map(pj);
      },
      async plan(id) {
        await wait(); const p = db.plans.find(x => x.id === id); if (!p || (p.surprise && !sur(id)?.revealed)) return null;
        return { ...pj(p), attendees: [...p.people].sort((a, b) => (b.u === p.host) - (a.u === p.host)).map(x => ({ id: x.u, name: nameOf(x.u), reliability: rel(x.u), checked: !!x.checked, host: x.u === p.host })) };
      },
      async createPlan(x) {
        await wait(); if (new Date(x.starts_at) < Date.now() + 15 * 60e3) fail('Elige una fecha entre dentro de 15 minutos y los próximos 60 días');
        if (db.plans.filter(p => p.host === me() && p.status === 'open' && new Date(p.starts_at) > Date.now()).length >= 5) fail('Puedes tener como mucho 5 planes abiertos a la vez');
        const id = 'p-' + uid(); db.plans.push({ id, host: me(), sport: x.sport, starts_at: x.starts_at, duration_min: x.duration_min, place: x.place, city: x.city, slots: x.slots, level: x.level, note: x.note || '', venue_id: x.venue_id, status: 'open', surprise: false, code: String(Math.floor(1e5 + Math.random() * 9e5)), people: [{ u: me(), checked: null }] });
        save(); setTimeout(() => { const p = db.plans.find(y => y.id === id); if (p && p.people.length < p.slots) { p.people.push({ u: 'marcos', checked: null }); save(); } }, 2500); return id;
      },
      async join(id) {
        await wait(); const p = find(id); if (p.status !== 'open' || new Date(p.starts_at) <= Date.now()) fail('Este plan ya no admite gente');
        if (p.people.some(x => x.u === me())) return; if (p.people.length >= p.slots) fail('El plan está completo');
        const s = sur(id), r = rel(me()); if (s && r !== null && r < s.min_reliability) fail(`El plan sorpresa pide una fiabilidad del ${s.min_reliability} % o más. La tuya es del ${r} %.`);
        p.people.push({ u: me(), checked: null }); save();
      },
      async leave(id) {
        await wait(); const p = find(id); if (p.host === me()) fail('Organizas este plan: si no puedes, cancélalo');
        const late = new Date(p.starts_at) - Date.now() < 864e5; p.people = p.people.filter(x => x.u !== me()); if (late) db.strikes.push({ u: me(), plan: id, kind: 'late_leave' }); save(); return late;
      },
      async cancel(id) {
        await wait(); const p = find(id); if (p.host !== me()) fail('Solo quien organiza puede cancelar el plan');
        const late = new Date(p.starts_at) - Date.now() < 864e5 && p.people.length > 1; p.status = 'cancelled'; if (late) db.strikes.push({ u: me(), plan: id, kind: 'late_cancel' }); save(); return late;
      },
      async hostCode(id) { await wait(); const p = find(id); if (p.host !== me()) fail('Solo quien organiza puede mostrar el código'); p.people.find(x => x.u === me()).checked = new Date().toISOString(); save(); return p.code; },
      async checkin(id, code) {
        await wait(); const p = find(id), m = p.people.find(x => x.u === me()); if (!m) fail('No estás apuntado a este plan');
        if (String(code).trim() !== p.code) fail('El código no es correcto'); m.checked = m.checked || new Date().toISOString(); save();
      },
      async venues(city) { await wait(60); return db.venues.filter(v => v.active && v.city.toLowerCase() === (city || '').trim().toLowerCase()).map(({ id, name, address, offer, discount }) => ({ id, name, address, offer, discount })); },
      async perk(id) {
        await wait(60); const p = find(id), m = p.people.find(x => x.u === me()); if (!p.venue_id || !m?.checked) return null;
        let k = db.perks.find(x => x.plan === id && x.u === me()); const v = db.venues.find(x => x.id === p.venue_id);
        if (!k) { k = { plan: id, u: me(), venue: v.id, code: 'Q-' + String(Math.floor(Math.random() * 1e5)).padStart(5, '0'), redeemed_at: null }; db.perks.push(k); save(); }
        return { code: k.code, redeemed_at: k.redeemed_at, name: v.name, address: v.address, offer: v.offer, discount: v.discount };
      },
      async myVenues() {
        await wait(); const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
        return db.venues.filter(v => v.owner === '@me').map(v => ({ id: v.id, name: v.name, address: v.address, offer: v.offer, discount: v.discount,
          coming: db.plans.filter(p => p.venue_id === v.id && p.status === 'open' && new Date(p.starts_at) > Date.now() - 6 * 36e5 && new Date(p.starts_at) < Date.now() + 7 * 864e5).sort((a, b) => a.starts_at < b.starts_at ? -1 : 1).map(p => ({ sport: p.surprise && !sur(p.id)?.revealed ? 'Plan sorpresa' : p.sport, starts_at: p.starts_at, people: p.people.length })),
          month_codes: db.redeemed + db.perks.filter(k => k.venue === v.id && k.redeemed_at && new Date(k.redeemed_at) >= m0).length, month_groups: 7 + new Set(db.perks.filter(k => k.venue === v.id && k.redeemed_at).map(k => k.plan)).size }));
      },
      async redeem(code) {
        await wait(); const c = code.trim().toUpperCase();
        if (c === 'Q-48210') { if (db.demoRedeemed) fail('Este código ya se usó a las ' + db.demoRedeemed); db.demoRedeemed = new Date().toTimeString().slice(0, 5); db.redeemed++; save(); return { name: 'Carmen', sport: 'Running', discount: 15, offer: 'Café y tostada' }; }
        const k = db.perks.find(x => x.code === c && db.venues.find(v => v.id === x.venue)?.owner === '@me'); if (!k) fail('Este código no es de tu local');
        if (k.redeemed_at) fail('Este código ya se usó a las ' + new Date(k.redeemed_at).toTimeString().slice(0, 5));
        k.redeemed_at = new Date().toISOString(); save(); const v = db.venues.find(x => x.id === k.venue);
        return { name: nameOf(k.u), sport: find(k.plan).sport, discount: v.discount, offer: v.offer };
      },
      async surprise() {
        await wait(60); const c = (prof()?.city || '').toLowerCase();
        const s = db.surprises.find(x => { const p = db.plans.find(y => y.id === x.plan_id); return p && p.status === 'open' && p.city.toLowerCase() === c && Date.now() < new Date(p.starts_at).getTime() + 3 * 36e5; });
        if (!s) return null; const p = find(s.plan_id);
        if (!s.revealed && Date.now() >= new Date(s.reveal_at)) { s.revealed = true; p.sport = s.real_sport; p.place = s.real_place; p.note = s.real_note; save(); }
        return { id: p.id, starts_at: p.starts_at, slots: p.slots, people: p.people.length, mine: p.people.some(x => x.u === me()), zone: s.zone, intensity: s.intensity, hours: s.hours, price_max: s.price_max, hint: s.hint,
          reveal_at: s.reveal_at, min_reliability: s.min_reliability, my_reliability: rel(me()), revealed: s.revealed,
          title: s.revealed ? s.title : null, sport: s.revealed ? s.real_sport : null, place: s.revealed ? s.real_place : null, note: s.revealed ? s.real_note : null, venue: s.revealed ? venueOf(p)?.name : null };
      },
      async demoReveal() { db.surprises.forEach(s => { s.reveal_at = new Date(Date.now() - 1000).toISOString(); }); save(); },
      async adminVenues() { await wait(); return db.venues.map(v => ({ ...v, owner_email: v.owner === '@me' ? 'tu cuenta (demo)' : null })); },
      async adminSaveVenue(v) { await wait(); const o = { name: v.name, city: v.city, address: v.address, offer: v.offer, discount: +v.discount, active: v.active !== false }; const id = 'v-' + uid(); db.venues.push({ id, owner: null, ...o }); save(); return id; },
      async adminCreateSurprise(x) {
        await wait(); const id = 'ps-' + uid();
        db.plans.push({ id, host: me(), sport: 'Plan sorpresa', starts_at: x.starts_at, duration_min: Math.round((x.hours || 2) * 60), place: 'Se desvela antes del plan', city: x.city, slots: x.slots, level: null, note: '', venue_id: x.venue_id || null, status: 'open', surprise: true, code: '123456', people: [{ u: me(), checked: null }] });
        db.surprises.unshift({ plan_id: id, zone: x.zone, intensity: x.intensity, hours: x.hours, price_max: x.price_max, hint: x.hint, reveal_at: x.reveal_at, min_reliability: 85, title: x.title, real_sport: x.sport, real_place: x.place, real_note: x.note, revealed: false });
        save(); return id;
      }
    };
  }

  window.data = real ? server() : demo();
})();

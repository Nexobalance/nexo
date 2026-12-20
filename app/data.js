// =============================================================
//  NEXO · datos
//  Con Supabase configurado habla con el servidor (funciones nx_*
//  de supabase/clubes.sql). Sin él, o con ?demo en la dirección,
//  funciona en modo demo con datos de ejemplo guardados solo en
//  este navegador.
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
      me: () => rpc('nx_me'),
      saveProfile: p => rpc('nx_save_profile', { p_name: p.name, p_city: p.city, p_pace: p.pace }),
      deleteMe: () => rpc('nx_delete_me'),
      home: () => rpc('nx_home'),
      clubs: city => rpc('nx_clubs', { p_city: city }),
      club: id => rpc('nx_club', { p_id: id }),
      createClub: c => rpc('nx_create_club', { p_name: c.name, p_city: c.city, p_zone: c.zone, p_about: c.about, p_meet: c.meet, p_instagram: c.instagram }),
      updateClub: c => rpc('nx_update_club', { p_id: c.id, p_name: c.name, p_zone: c.zone, p_about: c.about, p_meet: c.meet, p_instagram: c.instagram }),
      joinClub: id => rpc('nx_join_club', { p_id: id }),
      leaveClub: id => rpc('nx_leave_club', { p_id: id }),
      setRole: (club, user, role) => rpc('nx_set_role', { p_club: club, p_user: user, p_role: role }),
      saveSeries: x => rpc('nx_save_series', { p_id: x.id || null, p_club: x.club_id, p_title: x.title, p_dow: x.dow, p_time: x.at_time, p_duration: x.duration_min, p_distance: x.distance_km, p_place: x.place, p_paces: x.paces, p_slots: x.slots, p_sponsor: x.sponsor_id || null, p_active: x.active !== false }),
      createSession: x => rpc('nx_create_session', { p_club: x.club_id, p_title: x.title, p_starts_at: x.starts_at, p_duration: x.duration_min, p_distance: x.distance_km, p_place: x.place, p_paces: x.paces, p_slots: x.slots, p_sponsor: x.sponsor_id || null, p_note: x.note || '' }),
      cancelSession: id => rpc('nx_cancel_session', { p_id: id }),
      session1: id => rpc('nx_session', { p_id: id }),
      signup: (id, pace) => rpc('nx_signup', { p_id: id, p_pace: pace }),
      unsignup: id => rpc('nx_unsignup', { p_id: id }),
      code: id => rpc('nx_session_code', { p_id: id }),
      checkin: (id, code) => rpc('nx_checkin', { p_id: id, p_code: code }),
      perk: id => rpc('nx_perk', { p_id: id }),
      saveSponsor: v => rpc('nx_save_sponsor', { p_id: v.id || null, p_club: v.club_id, p_name: v.name, p_address: v.address, p_offer: v.offer, p_discount: v.discount, p_owner_email: v.owner_email || '', p_active: v.active !== false }),
      mySponsors: () => rpc('nx_my_sponsors'),
      redeem: code => rpc('nx_redeem', { p_code: code }),
      stats: id => rpc('nx_club_stats', { p_id: id })
    };
  }

  // ---------------------------------------------------------------
  //  MODO DEMO (sin servidor): imita las funciones nx_* del servidor
  // ---------------------------------------------------------------
  function demo() {
    const KEY = 'nexo-clubes-demo-v1';
    const wait = (ms = 110) => new Promise(r => setTimeout(r, ms));
    const uid = () => Math.random().toString(36).slice(2, 10);
    const fail = m => { throw new Error(m); };
    const H = 36e5, DAY = 864e5;
    // gente de ejemplo: [nombre, llegadas, faltas]
    const PEOPLE = { lucia: ['Lucía', 24, 0], carmen: ['Carmen', 9, 1], irene: ['Irene', 0, 0], marcos: ['Marcos', 14, 1], hugo: ['Hugo', 8, 0],
      diego: ['Diego', 31, 1], alvaro: ['Álvaro', 14, 3], sara: ['Sara', 6, 0], pablo: ['Pablo', 3, 1], nora: ['Nora', 18, 0], javi: ['Javi', 11, 2], elena: ['Elena', 5, 0] };
    const CLUB_PEOPLE = { c1: ['lucia', 'carmen', 'irene', 'marcos', 'hugo', 'diego', 'nora', 'javi'], c2: ['alvaro', 'sara', 'pablo', 'elena', 'diego', 'lucia'], c3: ['nora', 'javi', 'hugo'] };
    function seed() {
      return {
        user: null, accounts: {}, profiles: {}, strikes: [], perks: [], signups: [], sessions: [], demoRedeemed: null,
        clubs: [
          { id: 'c1', name: 'Chamberí Runners', city: 'Madrid', zone: 'Chamberí', about: 'Rodajes sin prisa entre semana y tirada larga el domingo. Siempre acabamos en La Tostadora.', meet: 'Glorieta de Quevedo, junto al quiosco', instagram: 'chamberirunners', owner: '@me' },
          { id: 'c2', name: 'Retiro Run Club', city: 'Madrid', zone: 'Retiro', about: 'Series los jueves y rodaje suave el sábado por la mañana. Todos los ritmos.', meet: 'Puerta de Alcalá, lado del parque', instagram: 'retirorunclub', owner: 'alvaro' },
          { id: 'c3', name: 'Madrid Río Runners', city: 'Madrid', zone: 'Arganzuela', about: 'Corremos junto al río al salir del trabajo. Grupo pequeño y constante.', meet: 'Puente de Toledo', instagram: '', owner: 'nora' }],
        members: Object.entries(CLUB_PEOPLE).flatMap(([c, ps]) => ps.map((u, i) => ({ club: c, u, role: (c === 'c2' && u === 'alvaro') || (c === 'c3' && u === 'nora') ? 'owner' : (c === 'c1' && i < 2) || (c === 'c2' && u === 'sara') ? 'pacer' : 'member', at: Date.now() - (60 - i) * DAY }))),
        sponsors: [
          { id: 'v1', club: 'c1', name: 'La Tostadora', address: 'C/ Ponzano 5, Chamberí', offer: 'Café y tostada', discount: 15, owner: '@me', active: true },
          { id: 'v2', club: 'c2', name: 'Kiosko del Retiro', address: 'Paseo de Coches, Retiro', offer: 'Zumo y bocadillo', discount: 20, owner: null, active: true }],
        series: [
          { id: 's1', club: 'c1', title: 'Rodaje del martes', dow: 2, at_time: '19:30', duration_min: 60, distance_km: 8, place: 'Glorieta de Quevedo', paces: ['5:00', '5:45', '6:30'], slots: 12, sponsor: 'v1', active: true },
          { id: 's2', club: 'c1', title: 'Series en el Canal', dow: 4, at_time: '19:30', duration_min: 75, distance_km: 9, place: 'Parque del Canal de Isabel II', paces: ['4:45', '5:30'], slots: 10, sponsor: 'v1', active: true },
          { id: 's3', club: 'c1', title: 'Tirada larga', dow: 0, at_time: '09:00', duration_min: 100, distance_km: 16, place: 'Glorieta de Quevedo', paces: ['5:15', '5:45', '6:15'], slots: 15, sponsor: 'v1', active: true },
          { id: 's4', club: 'c2', title: 'Series del jueves', dow: 4, at_time: '20:00', duration_min: 70, distance_km: 8, place: 'Puerta de Alcalá', paces: ['4:30', '5:15', '6:00'], slots: 12, sponsor: 'v2', active: true },
          { id: 's5', club: 'c2', title: 'Rodaje suave', dow: 6, at_time: '10:00', duration_min: 60, distance_km: 8, place: 'Puerta de Alcalá', paces: ['5:45', '6:30'], slots: 20, sponsor: 'v2', active: true },
          { id: 's6', club: 'c3', title: 'Río al salir del curro', dow: 3, at_time: '19:00', duration_min: 60, distance_km: 7, place: 'Puente de Toledo', paces: ['5:30', '6:15'], slots: 8, sponsor: null, active: true }],
        history: { c1: [21, 24, 19, 27, 29, 26, 33, 17], c1new: [3, 2, 4, 3, 5, 2, 6, 0], codes: 41 }
      };
    }
    let db; try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* lleno */ } };
    const me = () => db.user;
    const isMe = u => !!me() && (u === me() || u === '@me');
    const nameOf = u => isMe(u) ? db.profiles[me()]?.name : (PEOPLE[u]?.[0] || db.profiles[u]?.name || 'Alguien');
    const S = id => db.sessions.find(s => s.id === id) || fail('Esta sesión ya no existe');
    const club = id => db.clubs.find(c => c.id === id);
    function roleOf(c, u = me()) {
      if (!u) return null; const cl = club(c);
      if (cl && u === me() && isMe(cl.owner)) return 'owner';
      return db.members.find(m => m.club === c && m.u === u)?.role || null;
    }
    const ended = s => Date.now() > new Date(s.starts_at).getTime() + s.duration_min * 6e4;
    function rel(u) {
      if (u !== me()) { const x = PEOPLE[u]; if (!x) return null; return x[1] + x[2] ? Math.round(x[1] * 100 / (x[1] + x[2])) : null; }
      const a = db.signups.filter(g => g.u === u && g.checked && S(g.s).status === 'open').length, f = db.strikes.filter(k => k.u === u).length;
      return a + f ? Math.round(a * 100 / (a + f)) : null;
    }
    const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    function fill(cid) {
      const now = new Date();
      db.series.filter(r => r.club === cid && r.active).forEach(r => {
        for (let i = 0; i < 14; i++) {
          const d = new Date(now); d.setDate(d.getDate() + i); if (d.getDay() !== r.dow) continue;
          const [h, m] = r.at_time.split(':').map(Number); d.setHours(h, m, 0, 0); if (d <= now) continue;
          const iso = d.toISOString(); if (db.sessions.some(s => s.series === r.id && s.starts_at === iso)) continue;
          const s = { id: 'x' + uid(), club: cid, series: r.id, title: r.title, starts_at: iso, duration_min: r.duration_min, distance_km: r.distance_km, place: r.place, paces: [...r.paces], slots: r.slots, sponsor: r.sponsor, note: '', status: 'open', code: '123456', settled: false };
          db.sessions.push(s);
          // gente de ejemplo apuntada
          (CLUB_PEOPLE[cid] || []).forEach((u, j) => { if ((hash(u + iso) % 10) < 7) db.signups.push({ s: s.id, u, pace: s.paces[(hash(u) + j) % s.paces.length], status: 'going', at: Date.now() - (20 - j) * 1000, checked: null }); });
        }
      });
    }
    function seedToday() {
      if (db.today) return; db.today = true;
      const t = new Date(Date.now() + 40 * 6e4); t.setSeconds(0, 0); t.setMinutes(Math.ceil(t.getMinutes() / 5) * 5);
      const s = { id: 'today', club: 'c1', series: null, title: 'Rodaje de prueba', starts_at: t.toISOString(), duration_min: 60, distance_km: 7, place: 'Glorieta de Quevedo, junto al quiosco', paces: ['5:15', '6:00'], slots: 12, sponsor: 'v1', note: 'Sesión de la demo: registra tu llegada con el código 123456.', status: 'open', code: '123456', settled: false };
      db.sessions.push(s); ['lucia', 'carmen', 'irene', 'hugo', 'nora'].forEach((u, j) => db.signups.push({ s: s.id, u, pace: s.paces[j % 2], status: 'going', at: Date.now() - (20 - j) * 1000, checked: null }));
    }
    function settle() {
      db.sessions.forEach(s => {
        if (s.settled || s.status !== 'open' || Date.now() < new Date(s.starts_at).getTime() + (s.duration_min + 180) * 6e4) return;
        const gs = db.signups.filter(g => g.s === s.id);
        if (gs.some(g => g.checked)) gs.filter(g => g.u === me() && g.status === 'going' && !g.checked).forEach(() => db.strikes.push({ u: me(), s: s.id, kind: 'no_show' }));
        s.settled = true;
      });
    }
    const sponsorOf = s => { const v = db.sponsors.find(x => x.id === s.sponsor && x.active); return v ? { id: v.id, name: v.name, address: v.address, offer: v.offer, discount: v.discount } : null; };
    function sj(s) {
      const g = db.signups.find(x => x.s === s.id && x.u === me());
      return { id: s.id, club_id: s.club, club_name: club(s.club)?.name, title: s.title, starts_at: s.starts_at, duration_min: s.duration_min, distance_km: s.distance_km, place: s.place, paces: s.paces, slots: s.slots,
        note: s.note, status: s.status, series: !!s.series, going: db.signups.filter(x => x.s === s.id && x.status === 'going').length, capacity: s.slots * s.paces.length,
        my: g ? { pace: g.pace, status: g.status, checked: !!g.checked } : null, role: roleOf(s.club), sponsor: sponsorOf(s) };
    }
    const schedule = cid => db.series.filter(r => r.club === cid && r.active).sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7) || (a.at_time < b.at_time ? -1 : 1))
      .map(r => ({ id: r.id, title: r.title, dow: r.dow, at_time: r.at_time, duration_min: r.duration_min, distance_km: r.distance_km, place: r.place, paces: r.paces, slots: r.slots, sponsor_id: r.sponsor, active: r.active }));
    const members = cid => db.members.filter(m => m.club === cid && m.u !== me()).length + (roleOf(cid) ? 1 : 0);
    const trials = cid => db.signups.filter(g => g.u === me() && g.checked && S(g.s).club === cid).length;
    const needOwner = cid => { if (roleOf(cid) !== 'owner') fail('Solo quien gestiona el club puede hacer esto'); };
    function promote(sid, pace) {
      const s = S(sid); if (db.signups.filter(g => g.s === sid && g.pace === pace && g.status === 'going').length >= s.slots) return;
      const w = db.signups.filter(g => g.s === sid && g.pace === pace && g.status === 'waiting').sort((a, b) => ((rel(b.u) ?? 80) - (rel(a.u) ?? 80)) || a.at - b.at)[0];
      if (w) w.status = 'going';
    }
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
        await wait(60); const p = db.profiles[me()]; if (!me() || !p) return null; settle(); save();
        const mine = db.signups.filter(g => g.u === me() && g.checked && S(g.s).status === 'open');
        const clubs = db.clubs.filter(c => roleOf(c.id)).map(c => ({ id: c.id, name: c.name, role: roleOf(c.id) }));
        return { id: me(), ...p, reliability: rel(me()), runs: mine.length, km: mine.reduce((a, g) => a + (S(g.s).distance_km || 0), 0), strikes: db.strikes.filter(k => k.u === me()).length,
          streak: mine.length ? 1 : 0, clubs, sponsors: db.sponsors.filter(v => isMe(v.owner) && v.active).length };
      },
      async saveProfile(p) { await wait(); db.profiles[me()] = { name: p.name.trim(), city: p.city.trim(), pace: p.pace || '6:00' }; seedToday(); save(); },
      async deleteMe() { await wait(); localStorage.removeItem(KEY); db = seed(); authCb('SIGNED_OUT', null); },
      async home() {
        await wait(); settle(); db.clubs.filter(c => roleOf(c.id)).forEach(c => fill(c.id)); save();
        const mineClubs = new Set(db.clubs.filter(c => roleOf(c.id)).map(c => c.id));
        return db.sessions.filter(s => new Date(s.starts_at) < Date.now() + 14 * DAY && (
          (Date.now() < new Date(s.starts_at).getTime() + s.duration_min * 6e4 + 2 * H && mineClubs.has(s.club)) ||
          (new Date(s.starts_at) > Date.now() - 2 * DAY && db.signups.some(g => g.s === s.id && g.u === me()))))
          .sort((a, b) => a.starts_at < b.starts_at ? -1 : 1).map(sj);
      },
      async clubs(city) {
        await wait(); const c0 = (city || '').trim().toLowerCase();
        return db.clubs.filter(c => c.city.toLowerCase() === c0).map(c => ({ id: c.id, name: c.name, city: c.city, zone: c.zone, about: c.about, members: members(c.id), role: roleOf(c.id), schedule: schedule(c.id) }))
          .sort((a, b) => (!a.role - !b.role) || b.members - a.members);
      },
      async club(id) {
        await wait(); const c = club(id); if (!c) return null; fill(id); save(); const r = roleOf(id);
        return { id: c.id, name: c.name, city: c.city, zone: c.zone, about: c.about, meet: c.meet, instagram: c.instagram, role: r, members: members(id), schedule: schedule(id), trials: trials(id),
          sessions: db.sessions.filter(s => s.club === id && !ended(s) && new Date(s.starts_at) < Date.now() + 14 * DAY && (s.status === 'open' || r)).sort((a, b) => a.starts_at < b.starts_at ? -1 : 1).map(sj),
          sponsors: db.sponsors.filter(v => v.club === id && (v.active || r === 'owner')).map(v => ({ id: v.id, name: v.name, address: v.address, offer: v.offer, discount: v.discount, active: v.active, owner_email: r === 'owner' ? (isMe(v.owner) ? 'tu cuenta (demo)' : null) : null })) };
      },
      async createClub(x) {
        await wait(); if (db.clubs.filter(c => isMe(c.owner)).length >= 3) fail('Puedes gestionar como mucho 3 clubes');
        const id = 'c-' + uid(); db.clubs.push({ id, name: x.name.trim(), city: x.city.trim(), zone: (x.zone || '').trim(), about: (x.about || '').trim(), meet: (x.meet || '').trim(), instagram: (x.instagram || '').replace(/^[@\s]+/, '').trim(), owner: '@me' });
        save(); return id;
      },
      async updateClub(x) { await wait(); needOwner(x.id); Object.assign(club(x.id), { name: x.name.trim(), zone: x.zone.trim(), about: x.about.trim(), meet: x.meet.trim(), instagram: x.instagram.replace(/^[@\s]+/, '').trim() }); save(); },
      async joinClub(id) { await wait(); if (!roleOf(id)) db.members.push({ club: id, u: me(), role: 'member', at: Date.now() }); save(); },
      async leaveClub(id) { await wait(); if (roleOf(id) === 'owner') fail('Gestionas este club: no puedes salir'); db.members = db.members.filter(m => !(m.club === id && m.u === me())); save(); },
      async setRole(cid, u, role) { await wait(); needOwner(cid); const m = db.members.find(x => x.club === cid && x.u === u); if (m) m.role = role; save(); },
      async saveSeries(x) {
        await wait(); needOwner(x.club_id);
        let r = x.id && db.series.find(y => y.id === x.id);
        const o = { title: x.title.trim(), dow: x.dow, at_time: x.at_time, duration_min: x.duration_min, distance_km: x.distance_km, place: x.place.trim(), paces: x.paces, slots: x.slots, sponsor: x.sponsor_id || null, active: x.active !== false };
        if (r) {
          Object.assign(r, o);
          db.sessions = db.sessions.filter(s => !(s.series === r.id && new Date(s.starts_at) > Date.now() && !db.signups.some(g => g.s === s.id && g.u === me())));
          db.signups = db.signups.filter(g => db.sessions.some(s => s.id === g.s));
        } else { if (db.series.filter(y => y.club === x.club_id && y.active).length >= 10) fail('Como mucho 10 sesiones semanales por club'); r = { id: 'r-' + uid(), club: x.club_id, ...o }; db.series.push(r); }
        fill(x.club_id); save(); return r.id;
      },
      async createSession(x) {
        await wait(); needOwner(x.club_id); if (new Date(x.starts_at) < Date.now() + 15 * 6e4) fail('Elige una fecha entre dentro de 15 minutos y los próximos 90 días');
        const id = 'x' + uid(); db.sessions.push({ id, club: x.club_id, series: null, title: x.title.trim(), starts_at: x.starts_at, duration_min: x.duration_min, distance_km: x.distance_km, place: x.place.trim(), paces: x.paces, slots: x.slots, sponsor: x.sponsor_id || null, note: x.note || '', status: 'open', code: '123456', settled: false });
        save(); return id;
      },
      async cancelSession(id) { await wait(); const s = S(id); needOwner(s.club); s.status = 'cancelled'; save(); },
      async session1(id) {
        await wait(); const s = db.sessions.find(x => x.id === id); if (!s) return null;
        return { ...sj(s), meet: club(s.club)?.meet, trials: trials(s.club),
          groups: s.paces.map(pc => ({ pace: pc,
            going: db.signups.filter(g => g.s === id && g.pace === pc && g.status === 'going').sort((a, b) => ((roleOf(s.club, b.u) === 'pacer') - (roleOf(s.club, a.u) === 'pacer')) || a.at - b.at)
              .map(g => ({ id: g.u, name: nameOf(g.u), reliability: rel(g.u), checked: !!g.checked, role: roleOf(s.club, g.u) })),
            waiting: db.signups.filter(g => g.s === id && g.pace === pc && g.status === 'waiting').length })) };
      },
      async signup(id, pace) {
        await wait(); const s = S(id); if (s.status !== 'open' || new Date(s.starts_at) <= Date.now()) fail('Esta sesión ya no admite gente');
        if (!s.paces.includes(pace)) fail('Ese ritmo no está en esta sesión');
        const cur = db.signups.find(g => g.s === id && g.u === me()); if (cur && cur.pace === pace) return cur.status;
        const st = db.signups.filter(g => g.s === id && g.pace === pace && g.status === 'going' && g.u !== me()).length >= s.slots ? 'waiting' : 'going';
        if (!cur) db.signups.push({ s: id, u: me(), pace, status: st, at: Date.now(), checked: null });
        else { const old = cur.pace, was = cur.status; Object.assign(cur, { pace, status: st, at: Date.now() }); if (was === 'going') promote(id, old); }
        save(); return st;
      },
      async unsignup(id) {
        await wait(); const s = S(id), g = db.signups.find(x => x.s === id && x.u === me()); if (!g) return false;
        if (new Date(s.starts_at) <= Date.now()) fail('La sesión ya ha empezado');
        const late = g.status === 'going' && new Date(s.starts_at) - Date.now() < 12 * H;
        db.signups = db.signups.filter(x => x !== g); if (late) db.strikes.push({ u: me(), s: id, kind: 'late_cancel' });
        if (g.status === 'going') promote(id, g.pace); save(); return late;
      },
      async code(id) {
        await wait(); const s = S(id); if (!['owner', 'pacer'].includes(roleOf(s.club))) fail('Solo quien gestiona el club o marca ritmo puede mostrar el código');
        let g = db.signups.find(x => x.s === id && x.u === me()); if (!g) { g = { s: id, u: me(), pace: s.paces[0], status: 'going', at: Date.now(), checked: null }; db.signups.push(g); }
        g.checked = g.checked || new Date().toISOString(); g.status = 'going'; save(); return s.code;
      },
      async checkin(id, code) {
        await wait(); const s = S(id), g = db.signups.find(x => x.s === id && x.u === me()); if (!g) fail('Apúntate primero a la sesión');
        if (String(code).trim() !== s.code) fail('El código no es correcto'); g.checked = g.checked || new Date().toISOString(); g.status = 'going';
        // la gente de ejemplo también va llegando
        db.signups.filter(x => x.s === id && x.u !== me()).slice(0, 3).forEach(x => { x.checked = x.checked || new Date().toISOString(); });
        save();
      },
      async perk(id) {
        await wait(60); const s = S(id), g = db.signups.find(x => x.s === id && x.u === me()); const v = db.sponsors.find(x => x.id === s.sponsor && x.active);
        if (!v || !g?.checked) return null;
        let k = db.perks.find(x => x.s === id && x.u === me());
        if (!k) { k = { s: id, u: me(), sponsor: v.id, code: 'N-' + String(Math.floor(Math.random() * 1e5)).padStart(5, '0'), redeemed_at: null }; db.perks.push(k); save(); }
        return { code: k.code, redeemed_at: k.redeemed_at, name: v.name, address: v.address, offer: v.offer, discount: v.discount };
      },
      async saveSponsor(x) {
        await wait(); needOwner(x.club_id);
        const o = { name: x.name.trim(), address: (x.address || '').trim(), offer: (x.offer || '').trim(), discount: +x.discount || 15, active: x.active !== false };
        let v = x.id && db.sponsors.find(y => y.id === x.id);
        if (v) Object.assign(v, o); else { v = { id: 'v-' + uid(), club: x.club_id, owner: null, ...o }; db.sponsors.push(v); }
        save(); return v.id;
      },
      async mySponsors() {
        await wait(); const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
        return db.sponsors.filter(v => isMe(v.owner) && v.active).map(v => {
          const mine = db.perks.filter(k => k.sponsor === v.id && k.redeemed_at && new Date(k.redeemed_at) >= m0);
          return { id: v.id, name: v.name, club: club(v.club)?.name, offer: v.offer, discount: v.discount,
            month_codes: db.history.codes + mine.length + (db.demoRedeemed ? 1 : 0), month_runners: 23 + new Set(mine.map(k => k.u)).size,
            month_arrivals: 96 + db.signups.filter(g => g.checked && S(g.s).sponsor === v.id && new Date(g.checked) >= m0).length, last_month_codes: 37,
            coming: db.sessions.filter(s => s.sponsor === v.id && s.status === 'open' && new Date(s.starts_at) > Date.now() - 3 * H && new Date(s.starts_at) < Date.now() + 7 * DAY)
              .sort((a, b) => a.starts_at < b.starts_at ? -1 : 1).map(s => ({ title: s.title, starts_at: s.starts_at, going: db.signups.filter(g => g.s === s.id && g.status === 'going').length })) };
        });
      },
      async redeem(code) {
        await wait(); const c = code.trim().toUpperCase();
        if (c === 'N-48210') { if (db.demoRedeemed) fail('Este código ya se usó hoy a las ' + db.demoRedeemed); db.demoRedeemed = new Date().toTimeString().slice(0, 5); save(); return { name: 'Carmen', session: 'Rodaje del martes', discount: 15, offer: 'Café y tostada' }; }
        const k = db.perks.find(x => x.code === c); if (!k) fail('Este código no existe');
        const v = db.sponsors.find(x => x.id === k.sponsor); if (!isMe(v.owner)) fail('Este código no es de tu local');
        if (k.redeemed_at) fail('Este código ya se usó hoy a las ' + new Date(k.redeemed_at).toTimeString().slice(0, 5));
        k.redeemed_at = new Date().toISOString(); save(); return { name: nameOf(k.u), session: S(k.s).title, discount: v.discount, offer: v.offer };
      },
      async stats(id) {
        await wait(); if (!['owner', 'pacer'].includes(roleOf(id))) fail('Solo quien gestiona el club o marca ritmo puede ver el panel');
        const w = new Date(); w.setHours(0, 0, 0, 0); w.setDate(w.getDate() - ((w.getDay() + 6) % 7));
        const ex = id === 'c1';
        const live = db.signups.filter(g => g.checked && S(g.s).club === id && new Date(g.checked) >= w);
        const weeks = Array.from({ length: 8 }, (_, i) => {
          const d = new Date(w); d.setDate(d.getDate() - (7 - i) * 7);
          const a = (ex ? db.history.c1[i] : 0) + (i === 7 ? live.length : 0);
          return { week: d.toISOString(), arrivals: a, runners: Math.round(a * .8), new: (ex ? db.history.c1new[i] : 0) + (i === 7 && live.some(g => g.u === me()) && !ex ? 1 : 0) };
        });
        const people = [...(roleOf(id) ? [{ u: me() }] : []), ...db.members.filter(m => m.club === id && m.u !== me())].map(m => ({ id: m.u, name: nameOf(m.u), role: roleOf(id, m.u), reliability: rel(m.u),
          runs: m.u === me() ? db.signups.filter(g => g.u === me() && g.checked && S(g.s).club === id).length : PEOPLE[m.u]?.[1] || 0, last: null }))
          .sort((a, b) => ((b.role === 'owner') - (a.role === 'owner')) || ((b.role === 'pacer') - (a.role === 'pacer')) || b.runs - a.runs);
        return { members: members(id), weeks, new_8w: ex ? 25 : 0, new_back: ex ? 14 : 0, no_show_8w: ex ? 9 : 0, arrivals_8w: weeks.reduce((a, x) => a + x.arrivals, 0),
          codes_month: ex ? db.history.codes : 0, people };
      }
    };
  }

  window.data = real ? server() : demo();
})();

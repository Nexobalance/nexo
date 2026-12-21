// =============================================================
//  NEXO · datos
//  Con Supabase configurado habla con el servidor (funciones nt_*
//  de supabase/viajes.sql). Sin él, o con ?demo en la dirección,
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
        const r = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname + location.hash } }));
        return { needsConfirm: !r.session };
      },
      async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
      async signOut() { await sb.auth.signOut(); },
      async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async setPassword(password) { ok(await sb.auth.updateUser({ password })); },
      me: () => rpc('nt_me'),
      saveProfile: p => rpc('nt_save_profile', { p_name: p.name, p_city: p.city }),
      deleteMe: () => rpc('nt_delete_me'),
      trips: () => rpc('nt_trips'),
      trip: id => rpc('nt_trip', { p_id: id }),
      invite: code => rpc('nt_invite', { p_code: code }),
      join: (code, status) => rpc('nt_join', { p_code: code, p_status: status }),
      saveTrip: x => rpc('nt_save_trip', { p_id: x.id || null, p_title: x.title, p_race: x.race, p_city: x.city, p_race_date: x.race_date, p_start: x.start_date, p_end: x.end_date,
        p_distances: x.distances, p_about: x.about, p_url: x.signup_url, p_deadline: x.signup_deadline || null, p_stay: x.stay_note }),
      cancelTrip: id => rpc('nt_cancel_trip', { p_id: id }),
      setMe: (id, m) => rpc('nt_set_me', { p_id: id, p_status: m.status, p_distance: m.distance || '', p_registered: !!m.registered, p_room: !!m.room, p_seats: m.seats || 0, p_need_ride: !!m.need_ride }),
      ride: (id, driver) => rpc('nt_ride', { p_id: id, p_driver: driver || null }),
      fuel: (id, cost) => rpc('nt_fuel', { p_id: id, p_cost: cost }),
      chat: (id, after) => rpc('nt_chat', { p_trip: id, p_after: after ?? null }),
      send: (id, body) => rpc('nt_send', { p_trip: id, p_body: body }),
      chatDelete: mid => rpc('nt_chat_delete', { p_id: mid }),
      surprise: id => rpc('nt_surprise', { p_trip: id }),
      fuelPaid: (id, rider, paid) => rpc('nt_fuel_paid', { p_id: id, p_rider: rider, p_paid: !!paid }),
      leave: id => rpc('nt_leave', { p_id: id }),
      savePlan: x => rpc('nt_save_plan', { p_id: x.id || null, p_trip: x.trip_id, p_day: x.day, p_time: x.at_time || '', p_title: x.title, p_place: x.place, p_kind: x.kind, p_note: x.note, p_price: x.price ?? null }),
      deletePlan: id => rpc('nt_delete_plan', { p_id: id }),
      togglePlan: id => rpc('nt_plan_toggle', { p_id: id })
    };
  }

  // ---------------------------------------------------------------
  //  MODO DEMO (sin servidor): imita las funciones nt_* del servidor
  // ---------------------------------------------------------------
  function demo() {
    const KEY = 'nexo-viajes-demo-v1';
    const wait = (ms = 110) => new Promise(r => setTimeout(r, ms));
    const uid = () => Math.random().toString(36).slice(2, 10);
    const fail = m => { throw new Error(m); };
    const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const today = () => iso(new Date());
    const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
    const diffDays = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
    // el domingo que cae a unas n semanas
    const sunday = weeks => { const d = new Date(); d.setDate(d.getDate() + weeks * 7 + ((7 - d.getDay()) % 7)); return iso(d); };
    const PEOPLE = { lucia: 'Lucía', carmen: 'Carmen', marcos: 'Marcos', hugo: 'Hugo', diego: 'Diego', nora: 'Nora', javi: 'Javi', elena: 'Elena', pablo: 'Pablo', sara: 'Sara' };
    function seed() {
      const r1 = sunday(8), r2 = sunday(15), r3 = sunday(6);
      const P = (u, o = {}) => ({ u, role: 'member', status: 'going', distance: '', registered: false, room: false, seats: 0, need_ride: false, ride_with: null, fuel_cost: 0, fuel_paid: false, at: Date.now() - Math.random() * 9e8, ...o });
      return {
        user: null, accounts: {}, profiles: {},
        trips: [
          { id: 't1', code: 'SEVILLA7', title: 'Finde en Sevilla', race: 'Maratón de Sevilla', city: 'Sevilla', race_date: r1, start_date: addDays(r1, -2), end_date: r1,
            distances: ['42K'], about: 'Nos vamos el viernes por la tarde, cena de pasta, tapeo el sábado y celebración después de la carrera. Quien no corre también viene: hay plan para todos.',
            signup_url: 'https://www.zurichmaratonsevilla.es', signup_deadline: addDays(r1, -21), stay_note: 'Piso para 10 en Triana: 2 noches, unos 55 € por persona.', owner: '@me', status: 'open' },
          { id: 't2', code: 'LISBOA27', title: 'Lisboa a tope', race: 'Media Maratón de Lisboa', city: 'Lisboa', race_date: r2, start_date: addDays(r2, -2), end_date: r2,
            distances: ['10K', '21K'], about: 'Tres días en Lisboa con el grupo. Pastéis, miradores y la media cruzando el puente.', signup_url: '', signup_deadline: null,
            stay_note: 'Mirando hostal en Alfama. Decid si necesitáis cama.', owner: 'lucia', status: 'open' },
          { id: 't3', code: 'BILBAO10', title: 'Escapada a Bilbao', race: '10K nocturna de Bilbao', city: 'Bilbao', race_date: addDays(r3, -1), start_date: addDays(r3, -1), end_date: r3,
            distances: ['10K'], about: 'Carrera de noche, pintxos después y domingo de resaca bonita.', signup_url: '', signup_deadline: null, stay_note: '', owner: 'nora', status: 'open' }],
        people: {
          t1: [P('lucia', { distance: '42K', registered: true, room: true, seats: 3, fuel_cost: 96 }), P('carmen', { distance: '42K', registered: true, room: true, ride_with: 'lucia', fuel_paid: true }),
            P('marcos', { distance: '42K', room: true, need_ride: true }), P('hugo', { distance: '', room: true, ride_with: 'diego' }),
            P('diego', { distance: '42K', registered: true, room: true, seats: 4, fuel_cost: 84 }), P('nora', { distance: '42K', registered: true, ride_with: 'diego' }),
            P('javi', { status: 'maybe', distance: '42K' }), P('elena', { distance: '', room: true, need_ride: true })],
          t2: [P('lucia', { role: 'owner', distance: '21K', registered: true, room: true }), P('sara', { distance: '10K', room: true }), P('pablo', { distance: '21K' }), P('nora', { status: 'maybe', distance: '10K' })],
          t3: [P('nora', { role: 'owner', distance: '10K', registered: true, seats: 3 }), P('javi', { distance: '10K' }), P('hugo', { distance: '10K', ride_with: 'nora' })]
        },
        plans: [
          { id: 'p1', trip: 't1', day: addDays(r1, -2), at_time: '17:30', title: 'Salida desde Madrid', place: 'Atocha / coches desde Moncloa', kind: 'viaje', note: 'Tren de las 17:30 o coches. Avisad en qué vais.', price: null, by: 'lucia', who: ['lucia', 'carmen', 'diego', 'nora', 'hugo'] },
          { id: 'p2', trip: 't1', day: addDays(r1, -2), at_time: '21:30', title: 'Cena de pasta', place: 'Trattoria La Alameda', kind: 'cena', note: 'Carga de hidratos para el domingo.', price: 18, by: 'carmen', who: ['carmen', 'lucia', 'marcos', 'diego', 'nora', 'elena', 'hugo'] },
          { id: 'p3', trip: 't1', day: addDays(r1, -1), at_time: '10:30', title: 'Recoger dorsales y feria', place: 'Palacio de Exposiciones', kind: 'visita', note: '', price: null, by: 'diego', who: ['diego', 'carmen', 'lucia', 'nora'] },
          { id: 'p4', trip: 't1', day: addDays(r1, -1), at_time: '13:30', title: 'Tapeo por Triana', place: 'Calle Betis', kind: 'comida', note: 'Sin pasarse, que mañana se corre.', price: 15, by: 'elena', who: ['elena', 'hugo', 'marcos', 'carmen', 'lucia', 'diego'] },
          { id: 'p5', trip: 't1', day: addDays(r1, -1), at_time: '18:00', title: 'Paseo en barco por el Guadalquivir', place: 'Torre del Oro', kind: 'visita', note: 'Una hora, tranquilo, para soltar piernas.', price: 18, by: 'hugo', who: ['hugo', 'elena', 'nora'] },
          { id: 'p6', trip: 't1', day: r1, at_time: '08:30', title: 'Maratón de Sevilla', place: 'Estadio de La Cartuja', kind: 'carrera', note: 'Quedamos a las 7:45 en el piso para ir juntos. Quien no corre: animamos en el km 30.', price: null, by: '@me', who: [] },
          { id: 'p7', trip: 't1', day: r1, at_time: '14:30', title: 'Comida de celebración', place: 'Por decidir, ¿ideas?', kind: 'comida', note: 'Medallas puestas, obligatorio.', price: 30, by: 'lucia', who: ['lucia', 'carmen', 'diego', 'nora', 'marcos', 'elena', 'hugo'] },
          { id: 'p8', trip: 't2', day: addDays(r2, -1), at_time: '11:00', title: 'Tranvía 28 y miradores', place: 'Praça Martim Moniz', kind: 'visita', note: '', price: 3, by: 'sara', who: ['sara', 'lucia'] },
          { id: 'p9', trip: 't2', day: r2, at_time: '10:30', title: 'Media Maratón de Lisboa', place: 'Puente 25 de Abril', kind: 'carrera', note: '', price: null, by: 'lucia', who: [] },
          { id: 'p10', trip: 't3', day: addDays(r3, -1), at_time: '21:00', title: '10K nocturna de Bilbao', place: 'Ría de Bilbao', kind: 'carrera', note: '', price: null, by: 'nora', who: [] },
          { id: 'p11', trip: 't3', day: addDays(r3, -1), at_time: '23:00', title: 'Pintxos por el Casco Viejo', place: 'Plaza Nueva', kind: 'cena', note: '', price: 20, by: 'javi', who: ['javi', 'nora'] }]
      };
    }
    // mensajes de ejemplo del chat de cada viaje
    function seedMsgs() {
      const ago = m => new Date(Date.now() - m * 60000).toISOString();
      const M = (id, trip, u, body, min) => ({ id, trip, u, body, at: ago(min) });
      return [
        M(1, 't1', 'lucia', '¡Ya está creado el viaje! Apuntaos a los planes que os apetezcan 🙌', 60 * 26),
        M(2, 't1', 'diego', 'Yo llevo coche, me quedan 4 plazas. Salgo el viernes a las 16:00 desde Moncloa.', 60 * 25),
        M(3, 't1', 'carmen', 'Me pido ir con Lucía. Lucía, ¿te hago Bizum de la gasolina ya o al volver?', 60 * 24),
        M(4, 't1', 'lucia', 'Cuando quieras, ya lo he puesto en la app 😄', 60 * 23),
        M(5, 't1', 'elena', '¿Alguien sabe si en la feria del corredor dan la camiseta con el dorsal?', 180),
        M(6, 't1', 'nora', 'Sí, el año pasado la daban allí. Llevad el DNI.', 170),
        M(7, 't1', 'hugo', 'Yo no corro pero me encargo de las fotos en el km 30 📸', 45),
        M(8, 't2', 'lucia', 'Bienvenidos a Lisboa a tope 🇵🇹 ¿Alguien mira vuelos?', 60 * 50),
        M(9, 't2', 'sara', 'Yo miro el tren nocturno, que es más divertido', 60 * 49),
        M(10, 't3', 'nora', 'Pintxos después de la carrera, eso no se negocia 😂', 60 * 30)];
    }
    let db; try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
    if (!db.msgs) { db.msgs = seedMsgs(); db.mid = 100; }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* lleno */ } };
    const me = () => db.user;
    const isMe = u => !!me() && (u === me() || u === '@me');
    const nameOf = u => isMe(u) ? db.profiles[me()]?.name : (PEOPLE[u] || db.profiles[u]?.name || 'Alguien');
    const T = id => db.trips.find(t => t.id === id) || fail('Este viaje ya no existe');
    const ppl = id => db.people[id] || (db.people[id] = []);
    const mineP = id => ppl(id).find(p => isMe(p.u));
    const roleOf = id => { const t = db.trips.find(x => x.id === id); if (!t) return null; if (isMe(t.owner)) return 'owner'; return mineP(id)?.role || null; };
    const needMember = id => { if (!roleOf(id)) fail('Este viaje es solo para quien está en el grupo'); };
    const needOwner = id => { if (roleOf(id) !== 'owner') fail('Solo quien organiza el viaje puede hacer esto'); };
    // la persona que organiza también está en el grupo
    function ownerIn(t) { if (isMe(t.owner) && me() && !ppl(t.id).some(p => isMe(p.u))) ppl(t.id).unshift({ u: '@me', role: 'owner', status: 'going', distance: '', registered: false, room: false, seats: 0, need_ride: false, ride_with: null, at: Date.now() - 1e9 }); }
    function fixRides(id) {
      const ps = ppl(id);
      ps.forEach(r => { if (r.ride_with) { const d = ps.find(x => x.u === r.ride_with); if (!d || d.status !== 'going' || !d.seats) { r.ride_with = null; r.need_ride = true; r.fuel_paid = false; } } });
      ps.filter(d => d.seats > 0).forEach(d => ps.filter(r => r.ride_with === d.u).sort((a, b) => a.at - b.at).slice(d.seats).forEach(r => { r.ride_with = null; r.need_ride = true; r.fuel_paid = false; }));
      ps.forEach(d => { if (!d.seats) d.fuel_cost = 0; });
    }
    const pj = p => ({ status: p.status, distance: p.distance, registered: p.registered, room: p.room, seats: p.seats, need_ride: p.need_ride, ride_with: p.ride_with === '@me' ? me() : p.ride_with, fuel_cost: p.fuel_cost || 0, fuel_paid: !!p.fuel_paid });
    const idOf = u => isMe(u) ? me() : u;
    function tj(t) {
      const ps = ppl(t.id), m = mineP(t.id), r = roleOf(t.id);
      const next = db.plans.filter(p => p.trip === t.id && p.day >= today()).sort((a, b) => (a.day + (a.at_time || '')) < (b.day + (b.at_time || '')) ? -1 : 1)[0];
      return { id: t.id, code: r ? t.code : null, title: t.title, race: t.race, city: t.city, race_date: t.race_date, start_date: t.start_date, end_date: t.end_date, distances: t.distances,
        about: t.about, signup_url: t.signup_url, signup_deadline: t.signup_deadline, stay_note: t.stay_note, status: t.status, role: r, owner_name: nameOf(t.owner),
        going: ps.filter(p => p.status === 'going').length, maybe: ps.filter(p => p.status === 'maybe').length, plans: db.plans.filter(p => p.trip === t.id).length,
        names: ps.filter(p => p.status === 'going').slice(0, 5).map(p => nameOf(p.u)),
        next_plan: next ? { title: next.title, day: next.day, at_time: next.at_time, kind: next.kind } : null, my: m ? pj(m) : null };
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
        await wait(60); const p = db.profiles[me()]; if (!me() || !p) return null;
        const mine = db.trips.filter(t => t.status === 'open' && mineP(t.id)?.status === 'going');
        return { id: me(), ...p, trips: mine.length, done: mine.filter(t => t.end_date < today()).length, cities: new Set(mine.filter(t => t.race_date < today()).map(t => t.city.toLowerCase())).size };
      },
      async saveProfile(p) {
        await wait(); const first = !db.profiles[me()]; db.profiles[me()] = { name: p.name.trim(), city: p.city.trim() };
        // en la demo ya estás en dos viajes: uno lo organizas tú y a otro te han invitado
        if (first) { db.trips.forEach(ownerIn); if (!mineP('t2')) ppl('t2').push({ u: '@me', role: 'member', status: 'going', distance: '21K', registered: false, room: true, seats: 0, need_ride: false, ride_with: null, at: Date.now() }); }
        save();
      },
      async deleteMe() { await wait(); localStorage.removeItem(KEY); db = seed(); authCb('SIGNED_OUT', null); },
      async trips() {
        await wait(); db.trips.forEach(ownerIn);
        return db.trips.filter(t => roleOf(t.id) && t.end_date >= addDays(today(), -180) && (t.status === 'open' || roleOf(t.id) === 'owner')).sort((a, b) => a.start_date < b.start_date ? -1 : 1).map(tj);
      },
      async trip(id) {
        await wait(); const t = db.trips.find(x => x.id === id); if (!t || !roleOf(id)) return null;
        const going = ppl(id);
        return { ...tj(t),
          people: [...going].sort((a, b) => ((b.role === 'owner' || isMe(t.owner) && isMe(b.u)) - (a.role === 'owner' || isMe(t.owner) && isMe(a.u))) || (a.status < b.status ? -1 : a.status > b.status ? 1 : a.at - b.at))
            .map(p => ({ id: idOf(p.u), name: nameOf(p.u), city: 'Madrid', role: p.role, ...pj(p) })),
          plan_list: db.plans.filter(p => p.trip === id).sort((a, b) => (a.day + (a.at_time || '00')) < (b.day + (b.at_time || '00')) ? -1 : 1).map(p => ({
            id: p.id, day: p.day, at_time: p.at_time, title: p.title, place: p.place, kind: p.kind, note: p.note, price: p.price, by: nameOf(p.by),
            mine_edit: isMe(p.by) || roleOf(id) === 'owner', joined: p.who.some(isMe), count: p.who.length, who: p.who.map(nameOf) })) };
      },
      async invite(code) {
        await wait(); const t = db.trips.find(x => x.code === String(code).trim().toUpperCase() && x.status === 'open'); if (!t) return null;
        return { id: t.id, title: t.title, race: t.race, city: t.city, race_date: t.race_date, start_date: t.start_date, end_date: t.end_date, about: t.about, owner_name: nameOf(t.owner),
          going: ppl(t.id).filter(p => p.status === 'going').length, plans: db.plans.filter(p => p.trip === t.id).length, names: ppl(t.id).filter(p => p.status === 'going').slice(0, 6).map(p => nameOf(p.u)),
          member: !!roleOf(t.id), past: t.end_date < today() };
      },
      async join(code, status) {
        await wait(); const t = db.trips.find(x => x.code === String(code).trim().toUpperCase() && x.status === 'open'); if (!t) fail('Esta invitación ya no vale');
        if (t.end_date < today()) fail('Este viaje ya terminó');
        if (!mineP(t.id)) ppl(t.id).push({ u: '@me', role: 'member', status: status === 'maybe' ? 'maybe' : 'going', distance: '', registered: false, room: false, seats: 0, need_ride: false, ride_with: null, at: Date.now() });
        save(); return t.id;
      },
      async saveTrip(x) {
        await wait();
        if (x.start_date > x.race_date || x.race_date > x.end_date) fail('La carrera tiene que caer dentro de los días del viaje');
        if (diffDays(x.end_date, x.start_date) > 7) fail('El viaje puede durar como mucho 8 días');
        if (x.signup_deadline && x.signup_deadline > x.race_date) fail('Las inscripciones tienen que cerrar antes de la carrera');
        if (x.signup_url && !/^https?:\/\//i.test(x.signup_url)) fail('El enlace de inscripción tiene que empezar por https://');
        const o = { title: x.title.trim(), race: x.race.trim(), city: x.city.trim(), race_date: x.race_date, start_date: x.start_date, end_date: x.end_date, distances: x.distances,
          about: (x.about || '').trim(), signup_url: (x.signup_url || '').trim(), signup_deadline: x.signup_deadline || null, stay_note: (x.stay_note || '').trim() };
        if (x.id) {
          needOwner(x.id); Object.assign(T(x.id), o);
          ppl(x.id).forEach(p => { if (p.distance && !o.distances.includes(p.distance)) p.distance = ''; });
          db.plans.filter(p => p.trip === x.id).forEach(p => { if (p.day < o.start_date) p.day = o.start_date; if (p.day > o.end_date) p.day = o.end_date; if (p.kind === 'carrera') { p.day = o.race_date; p.title = o.race; } });
          save(); return x.id;
        }
        if (x.start_date < today()) fail('Elige fechas entre hoy y el año que viene');
        const id = 't-' + uid(); db.trips.push({ id, code: uid().slice(0, 8).toUpperCase(), owner: '@me', status: 'open', ...o });
        ppl(id).push({ u: '@me', role: 'owner', status: 'going', distance: '', registered: false, room: false, seats: 0, need_ride: false, ride_with: null, at: Date.now() });
        db.plans.push({ id: 'p-' + uid(), trip: id, day: o.race_date, at_time: '', title: o.race, place: '', kind: 'carrera', note: '', price: null, by: '@me', who: [] });
        save(); return id;
      },
      async cancelTrip(id) { await wait(); needOwner(id); T(id).status = 'cancelled'; save(); },
      async setMe(id, m) {
        await wait(); needMember(id); const t = T(id), p = mineP(id);
        if (m.distance && !t.distances.includes(m.distance)) fail('Esa distancia no está en este viaje');
        const going = m.status === 'going', seats = going ? Math.max(0, Math.min(8, m.seats || 0)) : 0, wants = going && !seats && !!m.need_ride;
        Object.assign(p, { status: m.status, distance: m.distance || '', registered: !!m.registered, room: !!m.room, seats, ride_with: wants ? p.ride_with : null, at: Date.now() });
        p.need_ride = wants && !p.ride_with;
        fixRides(id); save();
      },
      async ride(id, driver) {
        await wait(); const p = mineP(id); if (!p || p.status !== 'going') fail('Primero dinos que vas');
        if (!driver) { p.ride_with = null; p.need_ride = true; p.fuel_paid = false; save(); return; }
        if (p.seats) fail('Llevas tu propio coche');
        const d = ppl(id).find(x => x.u === driver); if (!d || d.status !== 'going' || !d.seats) fail('Ese coche ya no está disponible');
        if (ppl(id).filter(x => x.ride_with === driver && x !== p).length >= d.seats) fail('Ese coche ya está lleno');
        p.fuel_paid = p.ride_with === driver && !!p.fuel_paid; p.ride_with = driver; p.need_ride = false; p.at = Date.now(); save();
      },
      async fuel(id, cost) {
        await wait(); needMember(id); const p = mineP(id);
        if (!p.seats || p.status !== 'going') fail('Solo quien lleva coche puede poner la gasolina');
        if (cost == null || isNaN(cost) || cost < 0 || cost > 2000) fail('Pon una cantidad entre 0 y 2.000 €');
        p.fuel_cost = Math.round(cost * 100) / 100; save();
      },
      async chat(id, after) {
        await wait(); needMember(id); const owner = roleOf(id) === 'owner';
        return db.msgs.filter(m => m.trip === id && (after == null || m.id > after)).slice(-200)
          .map(m => ({ id: m.id, user: idOf(m.u), name: nameOf(m.u), body: m.body, at: m.at, mine: isMe(m.u), can_delete: isMe(m.u) || owner }));
      },
      async send(id, body) {
        await wait(); needMember(id); const b = (body || '').trim();
        if (T(id).status !== 'open') fail('Este viaje está cancelado');
        if (!b) fail('Escribe algo'); if (b.length > 1000) fail('Como mucho 1.000 caracteres');
        const m = { id: ++db.mid, trip: id, u: '@me', body: b, at: new Date().toISOString() }; db.msgs.push(m); save(); return m.id;
      },
      async surprise(id) {
        await wait(); needMember(id); const t = T(id);
        // demo: Sevilla con plan sorpresa gratis la víspera; Lisboa de pago
        if (t.id === 't1') return { day: addDays(t.race_date, -1), at_time: '20:30', price: 0, duration: '2 h' };
        if (t.id === 't2') return { day: addDays(t.race_date, -1), at_time: '', price: 15, duration: 'Toda la tarde' };
        return null;
      },
      async chatDelete(mid) {
        await wait(); const m = db.msgs.find(x => x.id === mid); if (!m) return;
        if (!isMe(m.u) && roleOf(m.trip) !== 'owner') fail('Solo puedes borrar tus mensajes');
        db.msgs = db.msgs.filter(x => x !== m); save();
      },
      async fuelPaid(id, rider, paid) {
        await wait(); needMember(id); const r = ppl(id).find(x => idOf(x.u) === rider);
        if (!r || !r.ride_with) fail('Esa persona no va en ningún coche');
        if (!isMe(r.u) && !isMe(r.ride_with)) fail('Solo quien paga o quien conduce puede marcarlo');
        r.fuel_paid = !!paid; save();
      },
      async leave(id) {
        await wait(); if (roleOf(id) === 'owner') fail('Organizas este viaje: no puedes salir. Puedes cancelarlo.');
        db.people[id] = ppl(id).filter(p => !isMe(p.u)); db.plans.filter(p => p.trip === id).forEach(p => { p.who = p.who.filter(u => !isMe(u)); });
        fixRides(id); save();
      },
      async savePlan(x) {
        await wait(); let p = x.id && db.plans.find(y => y.id === x.id); const tid = p ? p.trip : x.trip_id; needMember(tid); const t = T(tid);
        if (t.status !== 'open') fail('Este viaje está cancelado');
        if (!x.day || x.day < t.start_date || x.day > t.end_date) fail('Elige un día dentro del viaje');
        const o = { day: x.day, at_time: x.at_time || '', title: x.title.trim(), place: (x.place || '').trim(), kind: x.kind || 'otro', note: (x.note || '').trim(), price: x.price ?? null };
        if (p) {
          if (!isMe(p.by) && roleOf(tid) !== 'owner') fail('Solo quien propuso el plan o quien organiza puede cambiarlo');
          if (p.kind === 'carrera') Object.assign(p, { at_time: o.at_time, place: o.place, note: o.note }); else Object.assign(p, o);
        } else { p = { id: 'p-' + uid(), trip: tid, by: '@me', who: ['@me'], ...o }; db.plans.push(p); }
        save(); return p.id;
      },
      async deletePlan(id) {
        await wait(); const p = db.plans.find(y => y.id === id); if (!p) return;
        if (p.kind === 'carrera') fail('La carrera no se puede quitar del plan');
        if (!isMe(p.by) && roleOf(p.trip) !== 'owner') fail('Solo quien propuso el plan o quien organiza puede quitarlo');
        db.plans = db.plans.filter(y => y !== p); save();
      },
      async togglePlan(id) {
        await wait(); const p = db.plans.find(y => y.id === id) || fail('Este plan ya no existe'); needMember(p.trip);
        const on = p.who.some(isMe); p.who = on ? p.who.filter(u => !isMe(u)) : [...p.who, '@me']; save(); return !on;
      }
    };
  }

  window.data = real ? server() : demo();
})();

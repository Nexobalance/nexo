// =============================================================
//  NEXO · capa de datos
//  Dos motores con las mismas funciones:
//   - supabaseApi: la app real (usuarios, fotos, chat en tiempo real)
//   - demoApi:     modo demo, todo en el navegador, con perfiles de ejemplo
// =============================================================
(function () {
  const cfg = window.NEXO_CONFIG || {};
  const real = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase;

  // ---------------------------------------------------------------
  //  SUPABASE
  // ---------------------------------------------------------------
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/aac': 'aac' };
  const rid = () => (window.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  function supabaseApi() {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    let me = null;
    const ok = ({ data, error }) => { if (error) throw error; return data; };

    return {
      mode: 'supabase',
      async getUser() { const { data } = await sb.auth.getSession(); me = data.session?.user || null; return me; },
      onAuth(cb) { sb.auth.onAuthStateChange((ev, s) => { me = s?.user || null; cb(ev, me); }); },
      async signUp(email, password, data = {}) {
        const d = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname, data } }));
        me = d.session?.user || null;
        return { needsConfirm: !d.session };
      },
      async signIn(email, password) { const d = ok(await sb.auth.signInWithPassword({ email, password })); me = d.user; return me; },
      async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
      async setPassword(password) { ok(await sb.auth.updateUser({ password })); },
      async signOut() { await sb.auth.signOut(); me = null; },

      async getMyProfile() { return ok(await sb.from('profiles').select('*').eq('id', me.id).maybeSingle()); },
      async setAvailable(until) { return ok(await sb.from('profiles').update({ available_until: until }).eq('id', me.id).select().single()); },
      async saveProfile(p) {
        const row = { ...p, id: me.id, updated_at: new Date().toISOString() };
        let r = await sb.from('profiles').upsert(row).select().single();
        if (r.error && /main_sport|trato/.test(r.error.message || '') && ('main_sport' in row || 'trato' in row)) { delete row.main_sport; delete row.trato; r = await sb.from('profiles').upsert(row).select().single(); }   // por si aún no está la columna
        return ok(r);
      },
      async uploadPhoto(blob) {
        const path = `${me.id}/${Date.now()}.jpg`;
        const r = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (r.error) { const e = new Error('No se ha podido subir la foto: ' + r.error.message); e.photo = true; throw e; }
        return path;
      },
      async deletePhoto(path) { if (path) await sb.storage.from('photos').remove([path]); },
      photoUrl(path) { return path ? sb.storage.from('photos').getPublicUrl(path).data.publicUrl : ''; },

      async discover() { return ok(await sb.rpc('discover')); },
      async swipe(target, liked, sup) { return ok(await sb.rpc('swipe', { p_target: target, p_liked: liked, p_super: !!sup })); },
      // ---- Nexo Plus ----
      async myLimits() { try { return ok(await sb.rpc('my_limits')); } catch (e) { return null; } },
      async likesCount() { try { return ok(await sb.rpc('likes_count')) || 0; } catch (e) { return 0; } },
      async likesMe() { return ok(await sb.rpc('likes_me')); },
      async undoSwipe() { return ok(await sb.rpc('undo_swipe')); },
      async qrCode(id) { return ok(await sb.rpc('qr_code', { p_q: id })); },
      async checkIn(id, code) { return ok(await sb.rpc('check_in', { p_q: id, p_code: code })); },
      async qrConfirm(id) { ok(await sb.rpc('qr_confirm', { p_q: id })); },
      async pay(action, plan) {
        const { data } = await sb.auth.getSession(), t = data.session?.access_token;
        let r; try { r = await fetch(cfg.SUPABASE_URL + '/functions/v1/nexo-pay', { method: 'POST', headers: { Authorization: 'Bearer ' + t, apikey: cfg.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, plan }) }); }
        catch (e) { throw new Error('No hemos podido conectar con los pagos. Revisa tu internet.'); }
        if (r.status === 404 && action === 'checkout') throw new Error('Los pagos aún no están activados.');
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) throw new Error(d.error || 'No se ha podido abrir el pago');
        return d.url;
      },

      async myMatches() {
        const ms = ok(await sb.from('matches').select('*').order('created_at', { ascending: false }));
        if (!ms.length) return [];
        const others = ms.map(m => m.user_a === me.id ? m.user_b : m.user_a);
        const ps = ok(await sb.from('profiles').select('*').in('id', others));
        const msgs = ok(await sb.from('messages').select('*').in('match_id', ms.map(m => m.id)).order('created_at', { ascending: false }).limit(500));
        return ms.map((m, i) => ({
          id: m.id, created_at: m.created_at, seenOther: m.user_a === me.id ? m.seen_b : m.seen_a,
          other: ps.find(p => p.id === others[i]),
          last: msgs.find(x => x.match_id === m.id) || null,
          inbox: msgs.filter(x => x.match_id === m.id && x.sender !== me.id).map(x => x.created_at)   // para el contador de no leídos
        })).filter(m => m.other);
      },
      async messages(matchId) {
        // si aún no existe la tabla de reacciones (falta ejecutar schema.sql), cargamos el chat sin ellas
        const r = await sb.from('messages').select('*, reactions(user_id,emoji)').eq('match_id', matchId).order('created_at');
        return r.error ? ok(await sb.from('messages').select('*').eq('match_id', matchId).order('created_at')) : r.data;
      },
      async react(messageId, emoji) {
        if (!emoji) ok(await sb.from('reactions').delete().eq('message_id', messageId).eq('user_id', me.id));
        else ok(await sb.from('reactions').upsert({ message_id: messageId, user_id: me.id, emoji }, { onConflict: 'message_id,user_id' }));
      },
      async send(matchId, body, plan, replyTo) {
        const row = { match_id: matchId, sender: me.id, body, plan: plan ? { ...plan, status: 'pending' } : null };
        if (replyTo) row.reply_to = replyTo;
        let r = await sb.from('messages').insert(row).select().single();
        if (r.error && replyTo && /reply_to/.test(r.error.message || '')) { delete row.reply_to; r = await sb.from('messages').insert(row).select().single(); } // aún sin el SQL nuevo
        return ok(r);
      },
      async respondPlan(id, accept) { ok(await sb.rpc('respond_plan', { p_message: id, p_accept: accept })); },
      // fotos y audios del chat (carpeta privada "chat", una subcarpeta por nexo)
      async sendMedia(matchId, blob, media) {
        const type = (blob.type || '').split(';')[0], path = `${matchId}/${rid()}.${EXT[type] || 'bin'}`;
        const r = await sb.storage.from('chat').upload(path, blob, { contentType: type, upsert: false });
        if (r.error) throw new Error('No se ha podido enviar el archivo: ' + r.error.message);
        const m = { ...media, path }; if (m.once) m.opened = false;
        try { return ok(await sb.from('messages').insert({ match_id: matchId, sender: me.id, body: '', media: m }).select().single()); }
        catch (e) { await sb.storage.from('chat').remove([path]); throw e; }
      },
      async mediaUrl(path) {
        const { data, error } = await sb.storage.from('chat').createSignedUrl(path, 3600);
        if (error) throw error; return data.signedUrl;
      },
      async openOnce(msg) { const u = await this.mediaUrl(msg.media.path); ok(await sb.rpc('open_once', { p_message: msg.id })); return u; },
      async removeMedia(path) { await sb.storage.from('chat').remove([path]); },
      // avisos al móvil (push)
      async pushKey() {
        let r; try { r = await fetch(cfg.SUPABASE_URL + '/functions/v1/nexo-push'); } catch (e) { r = null; }
        if (!r || !r.ok) throw new Error('Los avisos todavía no están activados en el servidor de Quórum.');
        return (await r.json()).publicKey;
      },
      async pushSave(sub) { const j = sub.toJSON(); ok(await sb.from('push_subs').upsert({ endpoint: j.endpoint, user_id: me.id, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' })); },
      async pushRemove(endpoint) { if (me) await sb.from('push_subs').delete().eq('endpoint', endpoint); },
      async unmatch(id) { ok(await sb.rpc('unmatch', { p_match: id })); },
      async markSeen(id) { await sb.rpc('mark_seen', { p_match: id }); },
      // "escribiendo…": aviso efímero por tiempo real, sin guardar nada
      typing(matchId, onTyping) {
        const ch = sb.channel('typing:' + matchId, { config: { broadcast: { self: false } } })
          .on('broadcast', { event: 't' }, p => { if (p.payload?.u !== me.id) onTyping(); }).subscribe();
        return { send: () => ch.send({ type: 'broadcast', event: 't', payload: { u: me.id } }), leave: () => sb.removeChannel(ch) };
      },
      async saveLocation(lat, lon) { ok(await sb.from('user_locations').upsert({ user_id: me.id, lat, lon, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })); },
      async hasLocation() { const d = ok(await sb.from('user_locations').select('user_id').eq('user_id', me.id)); return d.length > 0; },
      async distances(ids) { if (!ids.length) return {}; const d = ok(await sb.rpc('distances', { p_ids: ids })); return Object.fromEntries(d.map(x => [x.id, x.km])); },
      async block(userId) { ok(await sb.from('blocks').insert({ blocker: me.id, blocked: userId })); },
      async report(userId, reason) { ok(await sb.from('reports').insert({ reporter: me.id, reported: userId, reason })); },
      async myBlocks() {
        const bs = ok(await sb.from('blocks').select('blocked').eq('blocker', me.id));
        if (!bs.length) return [];
        return ok(await sb.from('profiles').select('id,name,photo_path').in('id', bs.map(b => b.blocked)));
      },
      async unblock(userId) { ok(await sb.rpc('unblock', { p_user: userId })); },
      async deleteAccount() {
        // primero tus fotos, con la API de Storage (Supabase no deja borrarlas desde SQL)
        try { const { data } = await sb.storage.from('photos').list(me.id, { limit: 1000 }); if (data?.length) await sb.storage.from('photos').remove(data.map(f => me.id + '/' + f.name)); } catch (e) {}
        ok(await sb.rpc('delete_my_account'));
        try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
        me = null;
      },
      async stillHere() { try { const { data, error } = await sb.auth.getUser(); return !error && !!data?.user; } catch (e) { return true; } },

      // ---- liga y planes de dos ----
      async cancelPlan(id) { return ok(await sb.rpc('cancel_plan', { p_message: id })); },
      async checkPlan(id, answer) { return ok(await sb.rpc('check_plan', { p_message: id, p_answer: answer })); },
      async myLeague() { return ok(await sb.rpc('my_league')); },
      async leagueTable(city) { return ok(await sb.rpc('league_table', { p_city: city || null, p_month: null })); },
      async leagueStats(ids) { if (!ids.length) return {}; const d = ok(await sb.rpc('league_stats', { p_ids: ids })); return Object.fromEntries(d.map(x => [x.id, x])); },
      async partners(ids) { if (!ids.length) return {}; const r = await sb.rpc('partners', { p_ids: ids }); if (r.error) return {}; return Object.fromEntries(r.data.map(x => [x.id, x.n])); },
      // quedadas privadas e invitaciones
      async setPrivate(id, on) { ok(await sb.rpc('set_private', { p_q: id, p_private: on })); },
      async qInvite(id) { return ok(await sb.rpc('quedada_invite', { p_q: id })); },
      async inviteInfo(code) { return (ok(await sb.rpc('invite_info', { p_code: code })) || [])[0] || null; },
      async guestJoin(code, name) { return ok(await sb.rpc('guest_join', { p_code: code, p_name: name })); },
      async guestLeave(token) { ok(await sb.rpc('guest_leave', { p_token: token })); },
      async joinByCode(code, token) { return ok(await sb.rpc('join_by_code', { p_code: code, p_token: token || null })); },
      async qGuests(id) { return ok(await sb.rpc('q_guests', { p_q: id })) || []; },
      async removeGuest(id) { ok(await sb.rpc('remove_guest', { p_id: id })); },
      // eventos de la ciudad
      async events(city) { return ok(await sb.rpc('list_events', { p_city: city || '' })) || []; },
      async eventPeople(id) { return ok(await sb.rpc('event_people', { p_id: id })) || []; },
      async setGoing(id, on) { ok(await sb.rpc('set_going', { p_id: id, p_go: on })); },
      async proposeEvent(e) { return ok(await sb.rpc('propose_event', { p_title: e.title, p_sport: e.sport, p_city: e.city, p_place: e.place, p_at: e.at_utc, p_url: e.url || null, p_note: e.note || '' })); },
      async adminEvents() { return ok(await sb.rpc('admin_events')) || []; },
      async adminTodo() { const r = await sb.rpc('admin_todo'); return r.error ? null : r.data; },
      async adminEventReview(id, okk) { ok(await sb.rpc('admin_event_review', { p_id: id, p_ok: okk })); },
      async deleteEvent(id) { ok(await sb.rpc('delete_event', { p_id: id })); },
      async alerts() { return ok(await sb.from('quedada_alerts').select('*').order('created_at')); },
      async addAlert(a) { return ok(await sb.from('quedada_alerts').insert({ ...a, user_id: me.id }).select().single()); },
      async setAlert(id, patch) { ok(await sb.from('quedada_alerts').update(patch).eq('id', id)); },
      async delAlert(id) { ok(await sb.from('quedada_alerts').delete().eq('id', id)); },
      async makeFlash(id) { ok(await sb.rpc('make_flash', { p_q: id })); },
      // ---- Coach suplente ----
      async coachMe() { return ok(await sb.rpc('coach_me')); },
      async boxSave(name, address) { ok(await sb.rpc('box_save', { p_name: name, p_address: address })); },
      async coachSave(disc, certs, l1) { ok(await sb.rpc('coach_save', { p_disc: disc, p_certs: certs, p_l1: !!l1 })); },
      async coachAvailable(on) { ok(await sb.rpc('coach_available', { p_on: !!on })); },
      async coverCreate(c) { return ok(await sb.rpc('cover_create', { p_disc: c.discipline, p_at: c.starts_at, p_min: c.minutes, p_size: c.group_size, p_level: c.level, p_l1: !!c.need_l1, p_pay: c.pay_eur, p_notes: c.notes || '' })); },
      async coverBoxList() { return ok(await sb.rpc('cover_box_list')) || []; },
      async coverCancel(id) { ok(await sb.rpc('cover_cancel', { p_id: id })); },
      async coverOffers() { return ok(await sb.rpc('cover_offers')) || []; },
      async coverAccept(id) { ok(await sb.rpc('cover_accept', { p_id: id })); },
      async coverMine() { return ok(await sb.rpc('cover_mine')) || []; },
      async coverWithdraw(id) { ok(await sb.rpc('cover_withdraw', { p_id: id })); },
      async coverCode(id) { return ok(await sb.rpc('cover_code', { p_id: id })); },
      async coverCheckIn(id, code) { return ok(await sb.rpc('cover_checkin', { p_id: id, p_code: code })); },
      async coverFinish(id, rating, tags, bench) { ok(await sb.rpc('cover_finish', { p_id: id, p_rating: rating, p_tags: tags, p_bench: !!bench })); },
      async coverNoShow(id) { ok(await sb.rpc('cover_noshow', { p_id: id })); },
      async adminCoachPending() { const r = await sb.rpc('admin_coach_pending'); return r.error ? { boxes: [], coaches: [] } : (r.data || { boxes: [], coaches: [] }); },
      async adminCoachReview(kind, id, okk) { ok(await sb.rpc('admin_coach_review', { p_kind: kind, p_id: id, p_ok: okk })); },
      // ---- quedadas de grupo ----
      async quedadas() { return ok(await sb.rpc('list_quedadas')); },
      // ---- planes: locales del «después», códigos y plan sorpresa ----
      async listVenues(city) { return ok(await sb.rpc('list_venues', { p_city: city || '' })) || []; },
      async planAfters(ids) { if (!ids.length) return {}; const r = await sb.rpc('plan_afters', { p_ids: ids }); if (r.error) return {}; return Object.fromEntries((r.data || []).map(x => [x.id, x])); },
      async setAfterVenue(id, venue) { ok(await sb.rpc('set_after_venue', { p_q: id, p_venue: venue || null })); },
      async myPerk(id) { const r = await sb.rpc('my_perk', { p_q: id }); return r.error ? null : r.data; },
      async myVenues() { const r = await sb.rpc('my_venues'); return r.error ? [] : (r.data || []); },
      async venueRedeem(code) { return ok(await sb.rpc('venue_redeem', { p_code: code })); },
      async adminVenues() { return ok(await sb.rpc('admin_venues')) || []; },
      async adminSaveVenue(v) { return ok(await sb.rpc('admin_save_venue', { p_id: v.id || null, p_name: v.name, p_city: v.city, p_address: v.address, p_offer: v.offer, p_discount: v.discount, p_owner_email: v.owner_email || '', p_active: v.active !== false })); },
      async surpriseWeek() { const r = await sb.rpc('surprise_week'); return r.error ? null : r.data; },
      async adminCreateSurprise(x) { return ok(await sb.rpc('admin_create_surprise', { p_city: x.city, p_at: x.at_utc, p_when: x.when_label, p_slots: x.slots, p_zone: x.zone, p_intensity: x.intensity, p_hours: x.hours, p_price_max: x.price_max, p_hint: x.hint, p_reveal_at: x.reveal_at, p_title: x.title, p_sport: x.sport, p_place: x.place, p_note: x.note, p_venue: x.venue || null, p_min_reliab: 85 })); },
      async createQuedada(q) {
        const args = { p_sport: q.sport, p_at: q.at_utc, p_when: q.when_label, p_place: q.place, p_city: q.city, p_slots: q.slots, p_level: q.level, p_note: q.note, p_lat: q.lat ?? null, p_lon: q.lon ?? null, p_weekly: !!q.weekly, p_duration: q.duration ?? 60 };
        const r = await sb.rpc('create_quedada', args);
        if (r.error?.code === 'PGRST202') { delete args.p_duration; return ok(await sb.rpc('create_quedada', args)); }   // base de datos aún sin la duración
        return ok(r);
      },
      async joinSeries(id) { return ok(await sb.rpc('join_series', { p_series: id })); },
      async leaveSeries(id) { return ok(await sb.rpc('leave_series', { p_series: id })); },
      async cancelSeries(id) { return ok(await sb.rpc('cancel_series', { p_series: id })); },
      // ---- verificación ----
      async isAdmin() { try { return !!ok(await sb.rpc('is_admin')); } catch (e) { return false; } },
      async myVerification() { try { return ok(await sb.from('verifications').select('status, created_at').eq('user_id', me.id).maybeSingle()); } catch (e) { return null; } },
      async requestVerification(blob, gesture) {
        const path = `${me.id}/${rid()}.jpg`;
        const up = await sb.storage.from('verify').upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw new Error('No se ha podido subir el selfie: ' + up.error.message);
        ok(await sb.rpc('request_verification', { p_path: path, p_gesture: gesture }));
      },
      async adminPending() {
        const list = ok(await sb.rpc('admin_pending'));
        for (const x of list) { const u = await sb.storage.from('verify').createSignedUrl(x.path, 900); x.selfie = u.data?.signedUrl || ''; }
        return list;
      },
      async adminReview(user, okk) { const path = ok(await sb.rpc('admin_review', { p_user: user, p_ok: okk })); if (path) await sb.storage.from('verify').remove([path]); },
      // ---- álbumes por deporte ----
      async myAttended() { return ok(await sb.rpc('my_attended')) || []; },
      async qPhotos(user) { return ok(await sb.rpc('qphotos_of', { p_user: user, p_q: null })) || []; },
      async qPhotosOfQ(qid) { return ok(await sb.rpc('qphotos_of', { p_user: null, p_q: qid })) || []; },
      async addQPhoto(qid, blob) {
        const path = `${me.id}/qp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw new Error('No se ha podido subir la foto: ' + up.error.message);
        const r = await sb.rpc('add_qphoto', { p_q: qid, p_path: path });
        if (r.error) { await sb.storage.from('photos').remove([path]); ok(r); }
        return r.data;
      },
      async delQPhoto(id) { const path = ok(await sb.rpc('del_qphoto', { p_id: id })); if (path) await sb.storage.from('photos').remove([path]); },
      async reportQPhoto(id, reason) { ok(await sb.rpc('report_qphoto', { p_id: id, p_reason: reason || '' })); },
      async adminQReports() { return ok(await sb.rpc('admin_qreports')) || []; },
      async adminQReportDone(id, remove) { ok(await sb.rpc('admin_qreport_done', { p_id: id, p_remove: !!remove })); },
      // ---- valoraciones ----
      async giveKudos(to, ref, tags) { ok(await sb.rpc('give_kudos', { p_to: to, p_ref: ref, p_tags: tags })); },
      async kudosStats(ids) { if (!ids.length) return {}; try { const d = ok(await sb.rpc('kudos_stats', { p_ids: ids })); return Object.fromEntries(d.map(x => [x.id, x.tags])); } catch (e) { return {}; } },
      async kudosGiven(refs) { if (!refs.length) return []; try { return ok(await sb.from('kudos').select('to_user, ref').in('ref', refs)); } catch (e) { return []; } },
      // ---- tu año ----
      async myYear(y) { return ok(await sb.rpc('my_year', { p_year: y })); },
      // ---- buscar en los chats ----
      async searchMessages(q) {
        const t = q.replace(/[%_*\\,()]/g, ' ').trim(); if (t.length < 2) return [];
        return ok(await sb.from('messages').select('id, match_id, sender, body, created_at').ilike('body', `%${t}%`).order('created_at', { ascending: false }).limit(30));
      },
      async joinQuedada(id) { ok(await sb.rpc('join_quedada', { p_id: id })); },
      async leaveQuedada(id) { return ok(await sb.rpc('leave_quedada', { p_id: id })); },
      async cancelQuedada(id) { return ok(await sb.rpc('cancel_quedada', { p_id: id })); },
      async confirmQuedada(id, absent) { ok(await sb.rpc('confirm_quedada', { p_id: id, p_absent: absent })); },
      async qMembers(id) {
        const ms = ok(await sb.from('quedada_members').select('*').eq('quedada_id', id).order('joined_at'));
        if (!ms.length) return [];
        const ps = ok(await sb.from('profiles').select('*').in('id', ms.map(m => m.user_id)));
        return ms.map(m => ({ ...m, profile: ps.find(p => p.id === m.user_id) })).filter(m => m.profile);
      },
      // mensajes de otros en los chats de mis quedadas (para el numerito sin leer)
      async qUnread(since) { return ok(await sb.from('quedada_messages').select('id, quedada_id, created_at').neq('sender', me.id).gt('created_at', since).order('created_at', { ascending: false }).limit(500)); },
      async qMessages(id) { return ok(await sb.from('quedada_messages').select('*').eq('quedada_id', id).order('created_at').limit(300)); },
      async qSend(id, body) { return ok(await sb.from('quedada_messages').insert({ quedada_id: id, sender: me.id, body }).select().single()); },

      subscribe(onMessage, onMatch, onReact, onQ) {
        const ch = sb.channel('nexo-live')
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'quedada_messages' }, p => onQ && onQ('msg', p.new))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'quedada_members' }, p => onQ && onQ('member', p.new?.quedada_id ? p.new : p.old))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, p => onReact && onReact(p.eventType === 'DELETE' ? { ...p.old, emoji: null } : p.new))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, p => onMessage(p.new && p.new.id ? p.new : p.old))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, p => onMatch(p))
          .subscribe();
        return () => sb.removeChannel(ch);
      }
    };
  }

  // ---------------------------------------------------------------
  //  DEMO (sin servidor)
  // ---------------------------------------------------------------
  function demoApi() {
    const KEY = 'nexo-demo-v3';
    const SEED = [
      ['lucia', 'Lucía', 29, 'Madrid', 'Chamberí', { 'Pádel': 'Intermedio', 'Running': '10K' }, 1, ['Tardes entre semana', 'Fines de semana'], 'Busco pareja de pádel para los jueves y alguien con quien correr los domingos.'],
      ['alvaro', 'Álvaro', 33, 'Madrid', 'Arganzuela', { 'Escalada': '6b', 'Trekking': 'Montaña' }, 2, ['Fines de semana'], 'Bloque entre semana y vía los sábados. Me falta cordada fija.'],
      ['carmen', 'Carmen', 27, 'Madrid', 'Retiro', { 'Yoga': 'Vinyasa', 'Running': '5K' }, 0, ['Mañanas'], 'Empezando a correr. Me motiva hacerlo acompañada a primera hora.'],
      ['diego', 'Diego', 31, 'Madrid', 'Tetuán', { 'Pádel': 'Avanzado', 'Tenis': 'Intermedio' }, 2, ['Tardes entre semana'], 'Juego en liga los martes. Busco gente para pachangas exigentes.'],
      ['irene', 'Irene', 35, 'Madrid', 'Moncloa', { 'Ciclismo': 'Carretera', 'Natación': 'Aguas abiertas' }, 1, ['Fines de semana', 'Mañanas'], 'Salidas de 80 km los domingos y piscina dos días por semana.'],
      ['marcos', 'Marcos', 26, 'Madrid', 'Lavapiés', { 'Fútbol': 'Fútbol 7', 'Running': 'Media maratón' }, 1, ['Noches'], 'Nos falta uno para el fútbol 7 de los miércoles. ¿Te animas?'],
      ['sara', 'Sara', 30, 'Barcelona', 'Gràcia', { 'Surf': 'Intermedio', 'Yoga': 'Hatha' }, 1, ['Fines de semana'], 'Escapadas cuando hay buenas olas. Comparto coche.'],
      ['hugo', 'Hugo', 28, 'Madrid', 'Salamanca', { 'Tenis': 'Iniciación', 'Pádel': 'Iniciación' }, 0, ['Mañanas', 'Noches'], 'Recién llegado a la ciudad. Busco gente para aprender y pasarlo bien.']
    ].map(([id, name, age, city, zone, sports, level, schedules, bio]) => ({ id, name, age, city, zone, sports, level, schedules, bio, gender: { lucia: 'Mujer', carmen: 'Mujer', irene: 'Mujer', sara: 'Mujer' }[id] || 'Hombre', photo_path: null, demo: true, updated_at: new Date().toISOString() }));

    const fresh = () => ({ user: null, accounts: {}, profiles: Object.fromEntries(SEED.map(p => [p.id, p])), swipes: [], matches: [], messages: [], blocks: [], reactions: [] });
    let db; try { db = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { db = fresh(); }
    if (!db.reactions) db.reactions = [];
    if (!db.files) db.files = {};
    if (!db.league) db.league = [];
    { const t = new Date(); t.setHours(23, 59, 0, 0); ['lucia', 'marcos'].forEach(id => { if (db.profiles[id]) db.profiles[id].available_until = t.toISOString(); }); }
    if (!db.quedadas) { // quedadas de ejemplo
      const at = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x; };
      const label = d => d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') + ' · ' + String(d.getHours()).padStart(2, '0') + ':00';
      db.quedadas = [['diego', 'Pádel', 1, 19, 'Club Canal', 4, 2, 'Partido igualado, nivel 4ª. Faltan 2.'], ['lucia', 'Running', 2, 8, 'Parque del Retiro (puerta de Alcalá)', 8, 0, 'Rodaje suave de 8 km, ritmo 6:00.'], ['alvaro', 'Escalada', 4, 18, 'Sputnik Las Rozas', 5, 1, ''], ['sara', 'Surf', 6, 10, 'Barceloneta', 6, 1, 'Si hay olas 🌊']]
        .map(([h, sp, d, hr, pl, sl, lv, note], i) => { const t = at(d, hr); return { id: 'q-demo' + i, host: h, sport: sp, at_utc: t.toISOString(), when_label: label(t), place: pl, city: h === 'sara' ? 'Barcelona' : 'Madrid', slots: sl, level: lv, note, status: 'open', members: [h, ...(i === 1 ? ['carmen', 'irene'] : i === 0 ? ['hugo'] : [])], absent: [], msgs: [],
          lat: [40.4443, 40.4200, 40.4950, 41.3780][i], lon: [-3.7090, -3.6870, -3.8740, 2.1925][i], series_id: i === 1 ? 's-demo' : null, host_verified: i < 2 }; });
    }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
    // Coach suplente (demo): boxes de ejemplo con clases urgentes en tu ciudad
    const coD = () => {
      if (!db.co) {
        const city = db.profiles[db.user?.id]?.city || 'Madrid', at = (h, d = 0) => { const x = new Date(Date.now() + d * 864e5); x.setHours(h, 0, 0, 0); if (x < Date.now() + 36e5) x.setTime(Date.now() + 2 * 36e5); x.setMinutes(0, 0, 0); return x.toISOString(); };
        db.co = { box: null, coach: null, bench: [], drops: [], demoCity: city, reqs: [
          { id: 'cv-d1', box_id: 'bx-norte', discipline: 'CrossFit', starts_at: at(new Date().getHours() + 2), minutes: 60, group_size: 14, level: 'Mixto', need_l1: true, pay_eur: 25, notes: 'El WOD está en la pizarra.', status: 'open', coach_id: null, code: 'demod1', tags: [] },
          { id: 'cv-d2', box_id: 'bx-fenix', discipline: 'Hyrox', starts_at: at(19, 1), minutes: 60, group_size: 10, level: 'Avanzado', need_l1: false, pay_eur: 30, notes: '', status: 'open', coach_id: null, code: 'demod2', tags: [] },
          { id: 'cv-d3', box_id: 'bx-sur', discipline: 'Halterofilia', starts_at: at(7, 3), minutes: 90, group_size: 8, level: 'Iniciación', need_l1: false, pay_eur: 28, notes: 'Técnica de arrancada.', status: 'open', coach_id: null, code: 'demod3', tags: [] }] };
        save();
      }
      return db.co;
    };
    const boxD = id => { const c = db.co || {}, B = { 'bx-norte': ['Box Norte', 'Centro', 'C/ Mayor 12'], 'bx-fenix': ['Fénix Training', 'Norte', 'Av. de la Libertad 4'], 'bx-sur': ['Box Sur', 'Sur', 'C/ Olmo 7'] };
      if (c.box && id === c.box.id) return { box_name: c.box.name, box_zone: c.box.zone, box_address: c.box.address, box_city: c.box.city };
      const b = B[id] || ['Box', '', '']; return { box_name: b[0], box_zone: b[1], box_address: b[2], box_city: c.demoCity || 'Madrid' }; };
    const cardD = u => { const p = db.profiles[u] || {}, c = db.co || { reqs: [], drops: [], bench: [] }, me = u === db.user?.id;
      const mine = c.reqs.filter(r => r.coach_id === u && r.status === 'done'), rt = mine.filter(r => r.rating);
      return { id: u, name: p.name || 'Coach', photo_path: p.photo_path || null, city: p.city, zone: p.zone, verified: !!p.verified || !me,
        certs: me ? c.coach?.certs : 'CrossFit Level 2 · Técnico en Actividades Físicas', has_l1: me ? !!c.coach?.has_l1 : true, disciplines: me ? c.coach?.disciplines : ['CrossFit', 'Hyrox'],
        done: mine.length + (me ? 0 : 31), drops: c.drops.filter(d => d.coach === u).length, rating: rt.length ? Math.round(rt.reduce((a, r) => a + r.rating, 0) / rt.length * 10) / 10 : (me ? null : 4.9),
        benches: c.bench.filter(b => b === u).length + (me ? 0 : 2) }; };

    const uid = () => Math.random().toString(36).slice(2, 10);
    const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
    let listeners = [], typers = [];
    const emit = (kind, x) => listeners.forEach(l => kind === 'msg' ? l[0](x) : kind === 'react' ? l[2] && l[2](x) : l[1](x));
    const withRx = m => ({ ...m, reactions: db.reactions.filter(r => r.message_id === m.id).map(({ user_id, emoji }) => ({ user_id, emoji })) });
    const meId = () => db.user?.id;
    const err = m => { const e = new Error(m); throw e; };
    const evSeed = () => { if (db.events) return; const d = n => { const x = new Date(Date.now() + n * 864e5); x.setHours(10, 0, 0, 0); return x.toISOString(); };
      db.events = [{ id: 'ev1', title: 'Carrera popular del Retiro', sport: 'Running', city: 'Madrid', place: 'Parque del Retiro', at_utc: d(6), url: 'https://example.com', note: '5 y 10 km. Inscripción en la web oficial.', status: 'ok', by: 'lucia', going: ['lucia', 'diego'] },
        { id: 'ev2', title: 'Torneo de pádel de Navidad', sport: 'Pádel', city: 'Madrid', place: 'Club Canal', at_utc: d(9), url: null, note: 'Parejas mixtas, todos los niveles.', status: 'ok', by: 'diego', going: ['marcos'] }]; };
    // fotos de ejemplo para los álbumes de los perfiles de demo
    const demoPic = (c1, c2, em, k) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="600" height="900" fill="url(#g)"/><circle cx="${420 - k * 60}" cy="${200 + k * 30}" r="70" fill="#fff" opacity=".55"/><path d="M0 700 Q300 ${600 + k * 20} 600 700 V900 H0z" fill="#fff" opacity=".35"/><text x="300" y="560" font-size="220" text-anchor="middle">${em}</text></svg>`);
    if (!db.qphotos) {
      const ago = d => new Date(Date.now() - d * 864e5).toISOString();
      db.qphotos = [
        ['lucia', 'Pádel', 'Club Canal', 3, '#ffe28a', '#ffa94d', '🎾'], ['lucia', 'Pádel', 'Club Canal', 10, '#ffd6a0', '#ff8f6b', '🏆'], ['lucia', 'Pádel', 'Pádel Indoor Chamberí', 17, '#fff1b8', '#ffc24d', '🎾'],
        ['lucia', 'Running', 'Parque del Retiro', 5, '#ffc2b0', '#ff6fa0', '🏃‍♀️'], ['lucia', 'Running', 'Madrid Río', 12, '#ffd0c0', '#ef7287', '🌅'],
        ['diego', 'Pádel', 'Club Canal', 4, '#ffe28a', '#ffa94d', '🎾'], ['diego', 'Escalada', 'Sputnik Las Rozas', 8, '#d7f0b0', '#52c493', '🧗']]
        .map(([u, sp, pl, d, c1, c2, em], k) => ({ id: 'f-demo' + k, quedada_id: 'demo-past-' + k, user_id: u, sport: sp, place: pl, at_utc: ago(d), created_at: ago(d), path: demoPic(c1, c2, em, k % 3) }));
    }
    const qphD = fn => (db.qphotos || []).filter(fn).map(f => { const q = db.quedadas.find(x => x.id === f.quedada_id) || {}; const me = meId();
      return { ...f, name: db.profiles[f.user_id]?.name || 'Tú', place: q.place || f.place, at_utc: q.at_utc || f.at_utc, mine: f.user_id === me, can_remove: f.user_id === me || (q.members || []).includes(me) }; });
    // locales asociados y plan sorpresa de ejemplo
    const venD = () => {
      if (!db.venues) db.venues = [
        { id: 'v-tostadora', name: 'La Tostadora', city: 'Madrid', address: 'C/ Ponzano 5 · Chamberí', offer: 'Café + tostada', discount: 15, owner: '@me', active: true },
        { id: 'v-ponzano', name: 'Bar Ponzano', city: 'Madrid', address: 'C/ Ponzano 30 · Chamberí', offer: 'Caña + tapa', discount: 10, owner: null, active: true },
        { id: 'v-rio', name: 'Kiosko Madrid Río', city: 'Madrid', address: 'Puente de Toledo', offer: 'Brunch', discount: 20, owner: null, active: true }];
      if (!db.surprises) {
        const sat = new Date(); sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7 || 7)); sat.setHours(10, 0, 0, 0);
        const fri = new Date(sat); fri.setDate(fri.getDate() - 1); fri.setHours(20, 0, 0, 0);
        const lab = sat.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') + ' · 10:00';
        db.quedadas.push({ id: 'q-sorpresa', host: 'lucia', sport: 'Plan sorpresa', at_utc: sat.toISOString(), when_label: lab, place: 'Se desvela el viernes a las 20:00', city: 'Madrid', slots: 12, level: null, note: '', status: 'open',
          members: ['lucia', 'alvaro', 'carmen', 'diego', 'irene', 'marcos', 'hugo'], absent: [], msgs: [], after_venue: 'v-rio', duration_min: 120 });
        db.surprises = [{ id: 'q-sorpresa', zone: 'Centro', intensity: 2, hours: 2, price_max: 12, hint: 'Vas a acabar con los pies mojados… y desayunando.', reveal_at: fri.toISOString(),
          real_title: 'Paddle surf en Madrid Río + brunch', real_sport: 'Paddle surf', real_place: 'Madrid Río · embarcadero del Puente de Toledo', real_note: 'Trae ropa que se pueda mojar y una toalla. Tablas y monitor incluidos: 12 € con brunch.', revealed: false }];
      }
      if (!db.quedadas.some(q => q.id === 'q-rodaje')) {
        const t = new Date(); t.setHours(19, 30, 0, 0); if (t < Date.now() + 45 * 60e3) t.setDate(t.getDate() + 1);
        const lab = t.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') + ' · 19:30';
        db.quedadas.push({ id: 'q-rodaje', host: 'lucia', sport: 'Running', at_utc: t.toISOString(), when_label: lab, place: 'Canal de Isabel II · Chamberí', city: 'Madrid', slots: 8, level: 1, note: 'Rodaje de 6 km a 5:45 el km. Después, café.', status: 'open',
          members: ['lucia', 'carmen', 'irene', 'marcos', 'hugo', 'diego'], absent: [], msgs: [], after_venue: 'v-tostadora', duration_min: 60, lat: 40.4405, lon: -3.7035, host_verified: true, perks: { carmen: { code: 'NX-48210', at: new Date().toISOString() } } });
        const p = db.quedadas.find(q => q.id === 'q-demo0'); if (p) p.after_venue = 'v-ponzano';
      }
      save();
    };
    const qrFinishD = q => { if (q.status === 'open' && q.members.length >= 2 && q.members.every(m => (q.checked || []).includes(m))) { q.status = 'done'; q.absent = []; pts(10, 'quedada', q.id); } };
    const isPlusD = () => { const u = db.profiles[meId()]?.plus_until; return !!(u && new Date(u) > Date.now()); };
    // perfiles de ejemplo que «te han dado like» y a los que aún no has contestado
    const likersD = () => Object.values(db.profiles).filter(p => p.id !== meId() && p.demo && !db.swipes.some(s => s.swiper === meId() && s.target === p.id)).slice(0, 3);
    const pts = (p, reason, ref, other) => { db.league.push({ pts: p, reason, ref, other, at: new Date().toISOString() }); save(); };

    return {
      mode: 'demo',
      async getUser() { return db.user; },
      onAuth() {},
      async signUp(email, password, data = {}) {
        await wait();
        if (password.length < 6) err('La contraseña debe tener al menos 6 caracteres.');
        if (db.accounts[email]) err('Ya existe una cuenta con ese email.');
        db.accounts[email] = { id: 'me-' + uid(), email, password, user_metadata: data };
        db.user = { id: db.accounts[email].id, email, user_metadata: data }; save();
        return { needsConfirm: false };
      },
      async signIn(email, password) {
        await wait();
        const a = db.accounts[email];
        if (!a || a.password !== password) err('Email o contraseña incorrectos.');
        db.user = { id: a.id, email }; save(); return db.user;
      },
      async resetPassword() { await wait(); },
      async setPassword() { await wait(); },
      async signOut() { db.user = null; save(); },

      async getMyProfile() { await wait(); return db.profiles[meId()] || null; },
      async saveProfile(p) { await wait(); db.profiles[meId()] = { ...db.profiles[meId()], ...p, id: meId(), updated_at: new Date().toISOString() }; save(); return db.profiles[meId()]; },
      async setAvailable(until) { db.profiles[meId()].available_until = until; save(); return db.profiles[meId()]; },
      async uploadPhoto(blob) {
        const url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
        return url; // en demo la "ruta" es la propia imagen
      },
      async deletePhoto() {},
      photoUrl(path) { return path || ''; },

      async discover() {
        await wait(250); const me = meId();
        return Object.values(db.profiles).filter(p => p.id !== me
          && !db.swipes.some(s => s.swiper === me && s.target === p.id)
          && !db.blocks.some(b => b.blocker === me && b.blocked === p.id));
      },
      async swipe(target, liked, sup) {
        await wait(); const me = meId(), plus = isPlusD(), today = new Date().toDateString();
        const likedMe = likersD().some(x => x.id === target);
        const mineToday = db.swipes.filter(x => x.swiper === me && x.day === today);
        if (!plus && mineToday.length >= 25) err('LIMITE_PERFILES');
        if (sup && mineToday.filter(x => x.super).length >= (plus ? 5 : 1)) err('LIMITE_SUPER');
        db.swipes.push({ swiper: me, target, liked, super: !!sup, day: today, at: Date.now() });
        let mid = null;
        // en demo, los perfiles de ejemplo con algún deporte en común (o con súper nexo) te devuelven el like
        const mine = Object.keys(db.profiles[me]?.sports || {}), t = db.profiles[target];
        if (liked && t && (likedMe || sup || Object.keys(t.sports).some(s => mine.includes(s)))) {
          mid = 'm-' + uid(); db.matches.push({ id: mid, user_a: me, user_b: target, created_at: new Date().toISOString() });
        }
        save(); return mid;
      },
      async myMatches() {
        await wait(); const me = meId();
        return db.matches.filter(m => m.user_a === me || m.user_b === me).reverse().map(m => {
          const o = m.user_a === me ? m.user_b : m.user_a;
          const ms = db.messages.filter(x => x.match_id === m.id);
          return { id: m.id, created_at: m.created_at, seenOther: m.user_a === me ? m.seen_b : m.seen_a, other: db.profiles[o], last: ms[ms.length - 1] || null, inbox: ms.filter(x => x.sender !== me).map(x => x.created_at) };
        }).filter(m => m.other);
      },
      async messages(id) { await wait(); return db.messages.filter(m => m.match_id === id).map(withRx); },
      async react(messageId, emoji) {
        const me = meId(); db.reactions = db.reactions.filter(r => !(r.message_id === messageId && r.user_id === me));
        if (emoji) db.reactions.push({ message_id: messageId, user_id: me, emoji });
        save(); emit('react', { message_id: messageId, user_id: me, emoji: emoji || null });
      },
      async send(matchId, body, plan, replyTo) {
        const me = meId();
        const msg = { id: uid(), match_id: matchId, sender: me, body, plan: plan ? { ...plan, status: 'pending' } : null, reply_to: replyTo || null, created_at: new Date().toISOString() };
        db.messages.push(msg); save();
        // respuesta automática del perfil de ejemplo
        const m = db.matches.find(x => x.id === matchId), other = m && (m.user_a === me ? m.user_b : m.user_a);
        if (db.profiles[other]?.demo) setTimeout(() => {
          typers.filter(t => t.id === matchId).forEach(t => t.cb());
          if (m) { m[m.user_a === other ? 'seen_a' : 'seen_b'] = new Date().toISOString(); emit('match', { eventType: 'UPDATE', new: m }); }
        }, 500);
        if (db.profiles[other]?.demo) setTimeout(() => {
          if (plan) { msg.plan.status = 'accepted'; emit('msg', msg); }
          const e = plan ? '🔥' : '👍'; db.reactions.push({ message_id: msg.id, user_id: other, emoji: e }); emit('react', { message_id: msg.id, user_id: other, emoji: e });
          const r = { id: uid(), match_id: matchId, sender: other, body: plan ? `¡Hecho! ${plan.sport.toLowerCase()} ${plan.when.toLowerCase()}. ¿Dónde quedamos?` : '¡Hola! Me encanta la idea. ¿Qué día te viene bien?', plan: null, created_at: new Date().toISOString() };
          db.messages.push(r); save(); emit('msg', r);
        }, 1400);
        return msg;
      },
      async sendMedia(matchId, blob, media) {
        const data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
        const fid = uid(), me = meId(); db.files[fid] = data;
        const msg = { id: uid(), match_id: matchId, sender: me, body: '', plan: null, media: { ...media, path: 'demo/' + fid, ...(media.once ? { opened: false } : {}) }, created_at: new Date().toISOString() };
        db.messages.push(msg); save();
        const m = db.matches.find(x => x.id === matchId), other = m && (m.user_a === me ? m.user_b : m.user_a);
        if (db.profiles[other]?.demo) setTimeout(() => {
          if (msg.media.once) { msg.media.opened = true; delete db.files[fid]; emit('msg', msg); }
          const e = media.type === 'audio' ? '😂' : '❤️'; db.reactions.push({ message_id: msg.id, user_id: other, emoji: e }); save(); emit('react', { message_id: msg.id, user_id: other, emoji: e });
        }, 1600);
        return msg;
      },
      async mediaUrl(path) { const u = db.files[String(path).split('/')[1]]; if (!u) throw new Error('Este archivo ya no está disponible.'); return u; },
      async openOnce(msg) { const u = await this.mediaUrl(msg.media.path), m = db.messages.find(x => x.id === msg.id); if (m) m.media.opened = true; save(); return u; },
      async removeMedia(path) { delete db.files[String(path).split('/')[1]]; save(); },
      async pushKey() { err('Los avisos funcionan en la app real, no en el modo demo.'); },
      async pushSave() {},
      async pushRemove() {},
      async respondPlan(id, accept) { const m = db.messages.find(x => x.id === id); if (m?.plan) { m.plan.status = accept ? 'accepted' : 'declined'; save(); emit('msg', m); } },
      async markSeen() {},
      typing(matchId, cb) { const t = { id: matchId, cb }; typers.push(t); return { send() {}, leave() { typers = typers.filter(x => x !== t); } }; },
      async saveLocation(lat, lon) { db.loc = { lat, lon }; save(); },
      async hasLocation() { return !!db.loc; },
      async distances(ids) { // en demo, distancias de ejemplo
        if (!db.loc) return {}; return Object.fromEntries(ids.map(id => [id, 1 + [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 14]));
      },
      async unmatch(id) { db.matches = db.matches.filter(m => m.id !== id); db.messages = db.messages.filter(m => m.match_id !== id); db.reactions = db.reactions.filter(r => db.messages.some(m => m.id === r.message_id)); save(); emit('match'); },
      async block(userId) { db.blocks.push({ blocker: meId(), blocked: userId }); db.matches = db.matches.filter(m => !(m.user_a === userId || m.user_b === userId)); save(); },
      async report() { await wait(); },
      async myBlocks() { await wait(); return db.blocks.filter(b => b.blocker === meId()).map(b => db.profiles[b.blocked]).filter(Boolean); },
      async unblock(userId) { const me = meId(); db.blocks = db.blocks.filter(b => !(b.blocker === me && b.blocked === userId)); db.swipes = db.swipes.filter(s => !(s.swiper === me && s.target === userId)); save(); },
      async deleteAccount() {
        const me = meId(); delete db.profiles[me];
        for (const k in db.accounts) if (db.accounts[k].id === me) delete db.accounts[k];
        db.swipes = db.swipes.filter(s => s.swiper !== me); db.matches = db.matches.filter(m => m.user_a !== me && m.user_b !== me);
        db.user = null; save();
      },
      // ---- liga y planes de dos (demo: se resuelve al momento) ----
      async cancelPlan(id) {
        const m = db.messages.find(x => x.id === id); if (!m?.plan) err('no permitido');
        const late = m.plan.status === 'accepted' && m.plan.at_utc && new Date(m.plan.at_utc) - Date.now() < 864e5;
        if (late) pts(-15, 'cancelacion', id);
        m.plan = { ...m.plan, status: 'cancelled', cancelled_by: meId(), late: !!late }; save(); emit('msg', m); return !!late;
      },
      async checkPlan(id, answer) {
        const m = db.messages.find(x => x.id === id); if (!m?.plan) err('no permitido');
        if (new Date(m.plan.at_utc) > Date.now()) err('Podrás confirmarlo cuando haya pasado la hora del plan');
        const mt = db.matches.find(x => x.id === m.match_id), other = mt.user_a === meId() ? mt.user_b : mt.user_a;
        m.plan.check = { ...(m.plan.check || {}), [meId()]: answer, [other]: answer === 'noshow' ? 'si' : answer }; // la persona de ejemplo responde lo mismo
        const res = answer === 'si' ? 'hecho' : answer === 'noshow' ? 'disputa' : 'no';
        if (res === 'hecho') { if (!db.league.some(x => x.reason === 'quedada' && x.other === other)) pts(5, 'nueva', id); pts(10, 'quedada', id, other); }
        m.plan.league = res; save(); emit('msg', m); return res;
      },
      async myLeague() {
        await wait(); const L = db.league, mo = new Date(); mo.setDate(1); mo.setHours(0, 0, 0, 0);
        const month = L.filter(x => new Date(x.at) >= mo).reduce((a, x) => a + x.pts, 0);
        const t = await this.leagueTable();
        return { city: db.profiles[meId()]?.city || 'Madrid', month, total: L.reduce((a, x) => a + x.pts, 0), pos: t.find(x => x.user_id === meId())?.pos || null,
          done: L.filter(x => x.reason === 'quedada').length, flaky: L.filter(x => ['cancelacion', 'planton'].includes(x.reason)).length,
          streak: L.some(x => x.reason === 'quedada') ? 1 : 0, badges: [{ month: '2026-11-01', place: 2 }] };
      },
      async leagueTable() {
        const mine = db.league.reduce((a, x) => a + x.pts, 0), me = db.profiles[meId()];
        const rows = [['diego', 85], ['lucia', 70], ['marcos', 55], ['irene', 40], ['alvaro', 30], ['carmen', 25], ['hugo', 10]].map(([id, p]) => ({ user_id: id, name: db.profiles[id].name, photo_path: null, pts: p }));
        if (me && mine) rows.push({ user_id: me.id, name: me.name, photo_path: me.photo_path, pts: mine });
        rows.sort((a, b) => b.pts - a.pts); let pos = 0, last = null;
        return rows.map((x, i) => { if (x.pts !== last) { pos = i + 1; last = x.pts; } return { ...x, pos }; });
      },
      async leagueStats(ids) { const L = db.league, mine = { done: L.filter(x => x.reason === 'quedada').length, flaky: L.filter(x => x.reason === 'cancelacion' || x.reason === 'planton').length }; return Object.fromEntries(ids.map((id, i) => [id, id === meId() ? { id, ...mine, badges: [] } : { id, done: [12, 5, 0, 21, 3, 8, 1, 0][i % 8], flaky: [0, 1, 0, 2, 0, 0, 1, 0][i % 8], badges: i % 4 === 3 ? [{ month: '2026-11-01', place: 1 }] : [] }])); },
      async partners(ids) { const n = { lucia: 4, diego: 1, marcos: 3 }; return Object.fromEntries(ids.map(id => [id, n[id] || 0])); },
      // quedadas privadas e invitaciones (demo)
      async setPrivate(id, on) { const q = db.quedadas.find(x => x.id === id); q.private = on; save(); },
      async qInvite(id) { const q = db.quedadas.find(x => x.id === id); if (!q.members.includes(meId())) err('no permitido'); q.code = q.code || uid() + uid(); save(); return q.code; },
      async inviteInfo(code) { const q = db.quedadas.find(x => x.code === code); if (!q) return null; const h = db.profiles[q.host] || (q.host === meId() ? db.profiles[meId()] : null);
        return { id: q.id, sport: q.sport, at_utc: q.at_utc, when_label: q.when_label, place: q.place, city: q.city, slots: q.slots, taken: q.members.length + (q.guests || []).length, host_name: h?.name || 'Alguien', host_photo: h?.photo_path || null, status: q.status || 'open', duration_min: q.duration_min || 60, note: q.note || '', people: [...q.members.map(u => db.profiles[u]?.name).filter(Boolean), ...(q.guests || []).map(g => g.name)] }; },
      async guestJoin(code, name) { await wait(); const q = db.quedadas.find(x => x.code === code); if (!q) err('Este enlace no es válido'); if (!name.trim()) err('Escribe tu nombre'); if (q.members.length + (q.guests || []).length >= q.slots) err('La quedada está completa'); const tok = uid() + uid(); (q.guests = q.guests || []).push({ id: uid(), name: name.trim(), token: tok }); save(); return tok; },
      async guestLeave(token) { db.quedadas.forEach(q => { q.guests = (q.guests || []).filter(g => g.token !== token); }); save(); },
      async joinByCode(code, token) { const q = db.quedadas.find(x => x.code === code); if (!q) err('Este enlace no es válido'); if (q.members.includes(meId())) return q.id;
        const had = (q.guests || []).some(g => g.token === token); if (had) q.guests = q.guests.filter(g => g.token !== token); else if (q.members.length + (q.guests || []).length >= q.slots) err('La quedada está completa'); q.members.push(meId()); save(); return q.id; },
      async qGuests(id) { return (db.quedadas.find(x => x.id === id)?.guests || []).map(g => ({ id: g.id, name: g.name })); },
      async removeGuest(id) { db.quedadas.forEach(q => { q.guests = (q.guests || []).filter(g => g.id !== id); }); save(); },
      // eventos (demo)
      async events(city) { evSeed(); return db.events.filter(e => (e.status === 'ok' && e.city.toLowerCase() === (city || '').trim().toLowerCase()) || (e.by === meId() && e.status === 'pending')).filter(e => new Date(e.at_utc) > Date.now() - 6 * 3600e3).sort((a, b) => a.at_utc.localeCompare(b.at_utc))
        .map(e => ({ ...e, mine: e.by === meId(), going: e.going.length, i_go: e.going.includes(meId()), faces: e.going.filter(u => u !== meId()).slice(0, 4).map(u => ({ id: u, name: db.profiles[u]?.name, photo_path: db.profiles[u]?.photo_path })) })); },
      async eventPeople(id) { const e = db.events.find(x => x.id === id); return e.going.filter(u => u !== meId() && db.profiles[u]).map(u => ({ id: u, ...db.profiles[u] })); },
      async setGoing(id, on) { const e = db.events.find(x => x.id === id); e.going = e.going.filter(u => u !== meId()); if (on) e.going.push(meId()); save(); },
      async proposeEvent(e) { await wait(); evSeed(); const r = { id: uid(), ...e, by: meId(), status: 'pending', going: [] }; db.events.push(r); save(); return r.id; },
      async adminEvents() { return []; },
      async adminTodo() { return { events: 0, verif: db.verif?.status === 'pending' ? 1 : 0, photos: (db.qrep || []).length }; },
      async adminEventReview() {},
      async deleteEvent(id) { db.events = db.events.filter(e => e.id !== id); save(); },
      async alerts() { return (db.alerts || []).filter(a => a.user_id === meId()); },
      async addAlert(a) { db.alerts = db.alerts || []; if (db.alerts.filter(x => x.user_id === meId()).length >= 5) err('ALERTAS_LIMITE'); const r = { id: uid(), user_id: meId(), active: true, created_at: new Date().toISOString(), ...a }; db.alerts.push(r); save(); return r; },
      async setAlert(id, patch) { const x = (db.alerts || []).find(a => a.id === id); if (x) Object.assign(x, patch); save(); },
      async delAlert(id) { db.alerts = (db.alerts || []).filter(a => a.id !== id); save(); },
      async makeFlash(id) { const q = db.quedadas.find(x => x.id === id), t = new Date(q.at_utc) - Date.now(); if (t < 0 || t > 3 * 3600e3) err('RELAMPAGO_HORA'); if (db.quedadas.some(x => x.flash && x.host === meId() && Date.now() - new Date(x.created_at || 0) < 20 * 3600e3)) err('RELAMPAGO_LIMITE'); q.flash = true; q.created_at = q.created_at || new Date().toISOString(); save(); },
      // ---- Coach suplente (demo) ----
      async coachMe() { await wait(); const c = coD(), me = meId(), mo = new Date(); mo.setDate(1); mo.setHours(0, 0, 0, 0);
        const done = c.reqs.filter(r => r.coach_id === me && r.status === 'done' && new Date(r.done_at) >= mo);
        return { box: c.box, coach: c.coach, card: c.coach ? cardD(me) : null, month: done.reduce((a, r) => a + r.pay_eur, 0), month_n: done.length }; },
      async boxSave(name, address) { await wait(); const c = coD(), p = db.profiles[meId()]; c.box = { id: c.box?.id || 'bx-' + uid(), name, address, city: p.city, zone: p.zone || '', status: 'ok', created_at: new Date().toISOString() }; save(); },
      async coachSave(disc, certs, l1) { await wait(); const c = coD(); c.coach = { user_id: meId(), disciplines: disc, certs, has_l1: !!l1, available: c.coach ? c.coach.available : true, status: 'ok' }; save(); },
      async coachAvailable(on) { const c = coD(); if (c.coach) c.coach.available = !!on; save(); },
      async coverCreate(x) { await wait(); const c = coD(); if (!c.box || c.box.status !== 'ok') err('Tu box aún no está verificado');
        if (new Date(x.starts_at) < Date.now() + 10 * 60e3) err('Elige una hora entre los próximos 10 minutos y 14 días');
        const r = { id: 'cv-' + uid(), box_id: c.box.id, ...x, notes: x.notes || '', status: 'open', coach_id: null, code: 'demo' + uid().slice(0, 6), tags: [], created_at: new Date().toISOString() };
        c.reqs.push(r); save();
        setTimeout(() => { const y = coD().reqs.find(z => z.id === r.id); if (y && y.status === 'open') { y.status = 'filled'; y.coach_id = 'marcos'; y.accepted_at = new Date().toISOString(); save(); } }, 4000);
        return r.id; },
      async coverBoxList() { await wait(); const c = coD(); if (!c.box) return [];
        return c.reqs.filter(r => r.box_id === c.box.id).map(r => ({ ...r, code: undefined, coach: r.coach_id ? cardD(r.coach_id) : null, notified: 7, bench: c.bench.includes(r.coach_id) }))
          .sort((a, b) => a.starts_at < b.starts_at ? 1 : -1); },
      async coverCancel(id) { const r = coD().reqs.find(x => x.id === id); if (!r || !['open', 'filled'].includes(r.status) || r.checkin_at) err('Esta clase ya no se puede cancelar'); r.status = 'cancelled'; save(); },
      async coverOffers() { await wait(); const c = coD(), me = meId(); if (!c.coach || c.coach.status !== 'ok' || !c.coach.available) return [];
        return c.reqs.filter(r => r.status === 'open' && r.box_id !== c.box?.id && new Date(r.starts_at) > Date.now() && c.coach.disciplines.includes(r.discipline) && (!r.need_l1 || c.coach.has_l1) && !c.drops.some(d => d.id === r.id && d.coach === me))
          .map(r => ({ ...r, code: undefined, ...boxD(r.box_id), bench: r.box_id === 'bx-norte' })).sort((a, b) => a.starts_at < b.starts_at ? -1 : 1); },
      async coverAccept(id) { await wait(); const r = coD().reqs.find(x => x.id === id); if (!r || r.status !== 'open') err('YA_CUBIERTA'); r.status = 'filled'; r.coach_id = meId(); r.accepted_at = new Date().toISOString(); save(); },
      async coverMine() { await wait(); return coD().reqs.filter(r => r.coach_id === meId()).map(r => ({ ...r, code: undefined, ...boxD(r.box_id) })).sort((a, b) => a.starts_at < b.starts_at ? 1 : -1); },
      async coverWithdraw(id) { const c = coD(), r = c.reqs.find(x => x.id === id); if (!r || r.coach_id !== meId() || r.status !== 'filled' || r.checkin_at) err('No puedes dejar esta clase');
        if (new Date(r.starts_at) - Date.now() < 864e5) c.drops.push({ id, coach: meId(), kind: 'withdraw' }); r.status = 'open'; r.coach_id = null; save(); },
      async coverCode(id) { const r = coD().reqs.find(x => x.id === id); if (!r || r.status !== 'filled') err('La clase no tiene coach');
        setTimeout(() => { const y = coD().reqs.find(z => z.id === id); if (y && y.status === 'filled' && !y.checkin_at) { y.checkin_at = new Date().toISOString(); save(); } }, 3000); return r.code; },
      async coverCheckIn(id, code) { const r = coD().reqs.find(x => x.id === id); if (!r || r.code !== code) err('Este QR no es válido'); if (r.coach_id !== meId()) err('Esta clase no es tuya'); r.checkin_at = r.checkin_at || new Date().toISOString(); save(); return boxD(r.box_id).box_name; },
      async coverFinish(id, rating, tags, bench) { const c = coD(), r = c.reqs.find(x => x.id === id); if (!r || !r.checkin_at) err('El coach aún no ha fichado');
        Object.assign(r, { status: 'done', done_at: new Date().toISOString(), rating, tags }); c.bench = c.bench.filter(b => b !== r.coach_id); if (bench) c.bench.push(r.coach_id); save(); },
      async coverNoShow(id) { const c = coD(), r = c.reqs.find(x => x.id === id); if (!r || r.status !== 'filled' || r.checkin_at) err('No se puede marcar'); if (Date.now() < new Date(r.starts_at).getTime() + 15 * 60e3) err('Espera 15 minutos desde la hora de la clase');
        c.drops.push({ id, coach: r.coach_id, kind: 'noshow' }); r.status = 'cancelled'; save(); },
      async adminCoachPending() { return { boxes: [], coaches: [] }; },
      async adminCoachReview() {},
      // ---- planes (demo): locales, códigos y plan sorpresa ----
      async listVenues(city) { venD(); return db.venues.filter(v => v.active && (v.city || '').toLowerCase() === (city || '').trim().toLowerCase()).map(({ id, name, address, offer, discount }) => ({ id, name, address, offer, discount })); },
      async planAfters(ids) { venD(); return Object.fromEntries(ids.map(id => [id, db.quedadas.find(q => q.id === id)?.after_venue]).filter(x => x[1]).map(([id, v]) => { const x = db.venues.find(y => y.id === v); return [id, { id, venue_id: x.id, name: x.name, address: x.address, offer: x.offer, discount: x.discount }]; })); },
      async setAfterVenue(id, venue) { const q = db.quedadas.find(x => x.id === id); if (!q || q.host !== meId()) err('Solo quien organiza puede elegir el sitio de después'); q.after_venue = venue || null; save(); },
      async myPerk(id) {
        venD(); const q = db.quedadas.find(x => x.id === id), me = meId(); if (!q?.after_venue || !q.members.includes(me)) return null;
        const v = db.venues.find(x => x.id === q.after_venue), base = { name: v.name, discount: v.discount, offer: v.offer, address: v.address };
        const checked = (q.checked || []).includes(me) || (q.status === 'done' && !(q.absent || []).includes(me));
        if (!checked) return { locked: true, ...base };
        q.perks = q.perks || {}; if (!q.perks[me]) { q.perks[me] = { code: 'NX-' + String(Math.floor(Math.random() * 1e5)).padStart(5, '0'), at: new Date().toISOString() }; save(); }
        return { locked: false, ...base, code: q.perks[me].code, redeemed_at: q.perks[me].redeemed_at || null, checked_at: q.perks[me].at, expires_at: new Date(new Date(q.at_utc).getTime() + 18 * 36e5).toISOString() };
      },
      async myVenues() {
        venD(); const t0 = Date.now() - 12 * 36e5, t1 = Date.now() + 36 * 36e5, m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
        const all = db.quedadas.flatMap(q => Object.values(q.perks || {}).map(p => ({ ...p, v: q.after_venue, q: q.id })));
        return db.venues.filter(v => v.owner === '@me').map(v => ({ id: v.id, name: v.name, address: v.address, offer: v.offer, discount: v.discount,
          today: db.quedadas.filter(q => q.after_venue === v.id && q.status !== 'cancelled' && new Date(q.at_utc) >= t0 && new Date(q.at_utc) <= t1).sort((a, b) => a.at_utc < b.at_utc ? -1 : 1).map(q => ({ id: q.id, sport: q.sport, when_label: q.when_label, at_utc: q.at_utc, people: q.members.length })),
          month_codes: 31 + all.filter(p => p.v === v.id && p.redeemed_at && new Date(p.redeemed_at) >= m0).length, month_groups: 9 + new Set(all.filter(p => p.v === v.id && p.redeemed_at).map(p => p.q)).size }));
      },
      async venueRedeem(code) {
        await wait(); venD(); const c = (code || '').trim().toUpperCase();
        for (const q of db.quedadas) for (const [u, p] of Object.entries(q.perks || {})) {
          const v = db.venues.find(x => x.id === q.after_venue); if (p.code !== c || !v || v.owner !== '@me') continue;
          if (p.redeemed_at) err('Este código ya se usó a las ' + new Date(p.redeemed_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }));
          p.redeemed_at = new Date().toISOString(); save(); return { name: db.profiles[u]?.name || 'Cliente', discount: v.discount, offer: v.offer, sport: q.sport, when_label: q.when_label };
        }
        err('Este código no es de tu local');
      },
      async adminVenues() { venD(); return db.venues.map(v => ({ ...v, owner_email: v.owner === '@me' ? 'tu cuenta (demo)' : '' })); },
      async adminSaveVenue(v) { venD(); const x = v.id ? db.venues.find(y => y.id === v.id) : null; const o = { name: v.name.trim(), city: v.city.trim(), address: v.address.trim(), offer: v.offer.trim(), discount: +v.discount, active: v.active !== false };
        if (x) Object.assign(x, o); else db.venues.push({ id: 'v-' + uid(), owner: null, ...o }); save(); return x ? x.id : db.venues[db.venues.length - 1].id; },
      async surpriseWeek() {
        venD(); const me = meId(), city = (db.profiles[me]?.city || 'Madrid').toLowerCase();
        const s = db.surprises.filter(x => { const q = db.quedadas.find(y => y.id === x.id); return q && q.status === 'open' && (q.city || '').toLowerCase() === city && new Date(q.at_utc) > Date.now() - 3 * 36e5; })[0];
        if (!s) return null; const q = db.quedadas.find(y => y.id === s.id);
        if (!s.revealed && Date.now() >= new Date(s.reveal_at)) { s.revealed = true; q.sport = s.real_sport; q.place = s.real_place; q.note = s.real_note; save(); }
        const L = db.league, d = L.filter(x => x.reason === 'quedada').length, f = L.filter(x => x.reason === 'cancelacion' || x.reason === 'planton').length;
        return { id: q.id, at_utc: q.at_utc, when_label: q.when_label, city: q.city, slots: q.slots, members: q.members.length, mine: q.members.includes(me), zone: s.zone, intensity: s.intensity, hours: s.hours, price_max: s.price_max, hint: s.hint,
          reveal_at: s.reveal_at, min_reliab: 85, revealed: !!s.revealed, my_reliab: d + f ? Math.round(d * 100 / (d + f)) : null,
          title: s.revealed ? s.real_title : null, sport: s.revealed ? s.real_sport : null, place: s.revealed ? s.real_place : null, note: s.revealed ? s.real_note : null, after: s.revealed && q.after_venue ? db.venues.find(v => v.id === q.after_venue)?.name : null };
      },
      async demoReveal(id) { const s = db.surprises.find(x => x.id === id); if (s) { s.reveal_at = new Date(Date.now() - 1000).toISOString(); save(); } },
      async adminCreateSurprise(x) {
        venD(); const id = 'q-sor-' + uid();
        db.quedadas.push({ id, host: meId(), sport: 'Plan sorpresa', at_utc: x.at_utc, when_label: x.when_label, place: 'Se desvela antes del plan', city: x.city, slots: x.slots, level: null, note: '', status: 'open', members: [meId()], absent: [], msgs: [], after_venue: x.venue || null, duration_min: Math.round((x.hours || 2) * 60) });
        db.surprises.unshift({ id, zone: x.zone, intensity: x.intensity, hours: x.hours, price_max: x.price_max, hint: x.hint, reveal_at: x.reveal_at, real_title: x.title, real_sport: x.sport, real_place: x.place, real_note: x.note, revealed: false }); save(); return id;
      },
      // ---- quedadas (demo) ----
      async quedadas() {
        await wait(); venD(); const me = meId();
        return db.quedadas.filter(q => (q.status !== 'cancelled' && !q.private) || q.members.includes(me)).map(q => ({ ...q, host_name: db.profiles[q.host]?.name || 'Tú', host_photo: db.profiles[q.host]?.photo_path,
          members: q.members.length + (q.guests || []).length, private: !!q.private, mine: q.members.includes(me), hosting: q.host === me })).sort((a, b) => a.at_utc < b.at_utc ? -1 : 1);
      },
      async createQuedada(q) {
        await wait(); if (new Date(q.at_utc) < Date.now() + 15 * 60e3) err('Elige una fecha entre los próximos 15 minutos y 60 días');
        const id = 'q-' + uid(), sid = q.weekly ? 's-' + uid() : null;
        for (let i = 0; i < (q.weekly ? 4 : 1); i++) { const t = new Date(new Date(q.at_utc).getTime() + i * 7 * 864e5); db.quedadas.push({ ...q, duration_min: q.duration || 60, id: i ? id + '-' + i : id, at_utc: t.toISOString(), series_id: sid, fixed: !!sid, host: meId(), status: 'open', members: [meId()], absent: [], msgs: [] }); }
        save();
        setTimeout(() => { const x = db.quedadas.find(y => y.id === id); if (x && x.members.length < x.slots) { x.members.push('marcos'); save(); listeners.forEach(l => l[3] && l[3]('member', { quedada_id: id })); } }, 2500);
        return id;
      },
      async joinSeries(sid) { let n = 0; db.quedadas.filter(q => q.series_id === sid && q.status === 'open').forEach(q => { if (!q.members.includes(meId()) && q.members.length < q.slots) { q.members.push(meId()); n++; } q.fixed = true; }); save(); return n; },
      async leaveSeries(sid) { let n = 0; db.quedadas.filter(q => q.series_id === sid).forEach(q => { q.fixed = false; if (q.host !== meId() && new Date(q.at_utc) - Date.now() > 864e5 && q.members.includes(meId())) { q.members = q.members.filter(m => m !== meId()); n++; } }); save(); return n; },
      async cancelSeries(sid) { let n = 0; db.quedadas.filter(q => q.series_id === sid && q.status === 'open').forEach(q => { q.status = 'cancelled'; n++; }); save(); return n; },
      async isAdmin() { return true; },
      async qrCode(id) { const q = db.quedadas.find(x => x.id === id); if (!q || q.host !== meId()) err('no permitido'); const t = new Date(q.at_utc); if (Date.now() < t - 36e5) err('El QR se activa 1 hora antes de la quedada'); q.checked = [...new Set([...(q.checked || []), meId()])];
        // en la demo, los demás «escanean» a los pocos segundos
        setTimeout(() => { q.checked = [...new Set([...q.checked, ...q.members.filter(m => m !== meId()).slice(0, 1)])]; qrFinishD(q); save(); }, 3000); save(); return 'demo' + id.slice(-6); },
      async qrConfirm(id) { await wait(); const q = db.quedadas.find(x => x.id === id); if ((q.checked || []).length < 2) err('Hace falta que al menos otra persona escanee el QR'); q.absent = q.members.filter(m => !q.checked.includes(m)); q.status = 'done'; pts(10, 'quedada', id); save(); },
      async checkIn(id, code) { const q = db.quedadas.find(x => x.id === id); if (!q || code !== 'demo' + id.slice(-6)) err('Este QR no es válido'); if (!q.members.includes(meId())) err('No estás apuntado a esta quedada'); q.checked = [...new Set([...(q.checked || []), meId()])]; qrFinishD(q); save(); return q.sport; },
      async myLimits() { const today = new Date().toDateString(), m = db.swipes.filter(x => x.swiper === meId() && x.day === today); return { plus: isPlusD(), swipes: m.length, supers: m.filter(x => x.super).length }; },
      async likesCount() { return likersD().length; },
      async likesMe() { await wait(); if (!isPlusD()) err('SOLO_PLUS'); return likersD(); },
      async undoSwipe() { await wait(); if (!isPlusD()) err('SOLO_PLUS'); const i = db.swipes.map(x => x.swiper === meId()).lastIndexOf(true); if (i < 0) err('No hay nada que deshacer'); const t = db.swipes[i].target; if (db.matches.some(m => [m.user_a, m.user_b].includes(t) && [m.user_a, m.user_b].includes(meId()))) err('Con esa persona ya tienes nexo: no se puede deshacer'); db.swipes.splice(i, 1); save(); return t; },
      // en la demo, «pagar» activa el Plus un mes sin cobrar nada
      async pay(action) { await wait(500); const p = db.profiles[meId()]; if (action === 'portal') { p.plus_until = null; save(); return '#plus=fin'; } p.plus_until = new Date(Date.now() + 30 * 864e5).toISOString(); save(); return '#plus=ok'; },   // en la demo puedes probar el panel de administración
      async myVerification() { return db.verif || null; },
      async requestVerification(blob, gesture) { await wait(400); const sf = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); db.verif = { status: 'pending', gesture, selfie: sf }; save(); },
      async adminPending() { await wait(); const me = db.profiles[meId()]; return db.verif?.status === 'pending' ? [{ user_id: meId(), name: me.name, age: me.age, city: me.city, photo_path: me.photo_path, gesture: db.verif.gesture, selfie: db.verif.selfie }] : []; },
      async adminReview(user, okk) { db.verif = { status: okk ? 'approved' : 'rejected' }; if (db.profiles[user]) db.profiles[user].verified = okk; save(); },
      // ---- álbumes por deporte (demo) ----
      async myAttended() {
        await wait(); const me = meId();
        return db.quedadas.filter(q => q.members.includes(me) && ((q.checked || []).includes(me) || (q.status === 'done' && !(q.absent || []).includes(me))))
          .map(q => ({ id: q.id, sport: q.sport, place: q.place, at_utc: q.at_utc, photos: (db.qphotos || []).filter(f => f.quedada_id === q.id && f.user_id === me).length }));
      },
      async qPhotos(user) { await wait(); return qphD(f => f.user_id === user); },
      async qPhotosOfQ(qid) { await wait(); return qphD(f => f.quedada_id === qid); },
      async addQPhoto(qid, blob) {
        await wait(); const q = db.quedadas.find(x => x.id === qid), me = meId(); db.qphotos = db.qphotos || [];
        if (!q || !q.members.includes(me) || !((q.checked || []).includes(me) || q.status === 'done')) err('Solo puedes subir fotos de quedadas a las que hayas ido');
        const lim = (db.profiles[me]?.plus_until && new Date(db.profiles[me].plus_until) > Date.now()) ? 30 : 10;
        if (db.qphotos.filter(f => f.user_id === me && f.sport === q.sport).length >= lim) err('LIMITE_FOTOS');
        if (db.qphotos.filter(f => f.user_id === me && f.quedada_id === qid).length >= 5) err('Máximo 5 fotos por quedada');
        const path = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
        const id = 'f-' + uid(); db.qphotos.unshift({ id, quedada_id: qid, user_id: me, sport: q.sport, path, created_at: new Date().toISOString() }); save(); return id;
      },
      async delQPhoto(id) { await wait(); db.qphotos = (db.qphotos || []).filter(f => f.id !== id); save(); },
      async reportQPhoto(id, reason) { await wait(); db.qrep = [...(db.qrep || []), { id, reason }]; save(); },
      async adminQReports() { await wait(); return (db.qrep || []).map(r => { const f = (db.qphotos || []).find(x => x.id === r.id); return f && { id: f.id, path: f.path, sport: f.sport, name: db.profiles[f.user_id]?.name || 'Tú', reports: 1, reason: r.reason }; }).filter(Boolean); },
      async adminQReportDone(id, remove) { await wait(); db.qrep = (db.qrep || []).filter(r => r.id !== id); if (remove) db.qphotos = (db.qphotos || []).filter(f => f.id !== id); save(); },
      async giveKudos(to, ref, tags) { db.kudosGiven = db.kudosGiven || []; if (db.kudosGiven.some(k => k.ref === ref && k.to_user === to)) err('Ya has valorado a esta persona por esta quedada'); db.kudosGiven.push({ to_user: to, ref }); save(); },
      async kudosStats(ids) { const T = [{ puntual: 4, rollo: 6, repetiria: 3 }, { nivel: 5, motiva: 2 }, {}, { explica: 3, puntual: 2 }]; return Object.fromEntries(ids.map((id, i) => [id, T[i % 4]])); },
      async kudosGiven() { return db.kudosGiven || []; },
      async myYear(y) { await wait(300); const L = db.league; return { year: y, done: 23 + L.filter(x => x.reason === 'quedada').length, people: 14, pts: 310, sport: 'Pádel', sports: 3, month: 10, streak: 6, badges: 2, top_kudo: 'rollo', kudos: 17 }; },
      async searchMessages(q) { const t = q.trim().toLowerCase(); if (t.length < 2) return []; const ms = db.matches.filter(m => m.user_a === meId() || m.user_b === meId()).map(m => m.id); return db.messages.filter(m => ms.includes(m.match_id) && (m.body || '').toLowerCase().includes(t)).reverse().slice(0, 30); },
      async joinQuedada(id) { const q = db.quedadas.find(x => x.id === id); if (q.members.length >= q.slots) err('La quedada está completa'); if (!q.members.includes(meId())) q.members.push(meId()); save(); },
      async leaveQuedada(id) { const q = db.quedadas.find(x => x.id === id), late = new Date(q.at_utc) - Date.now() < 864e5; if (late) pts(-15, 'cancelacion', id); q.members = q.members.filter(m => m !== meId()); save(); return late; },
      async cancelQuedada(id) { const q = db.quedadas.find(x => x.id === id); if (!q || q.status !== 'open') throw new Error('no permitido'); const late = new Date(q.at_utc) - Date.now() < 864e5 && q.members.length > 1; if (late) pts(-15, 'cancelacion', id); q.status = 'cancelled'; save(); return late; },
      async confirmQuedada(id, absent) { const q = db.quedadas.find(x => x.id === id); q.absent = absent; q.status = 'done'; if (q.members.length - absent.length >= 2) pts(10, 'quedada', id); save(); },
      async qMembers(id) { const q = db.quedadas.find(x => x.id === id); return q.members.map(u => ({ user_id: u, absent: (q.absent || []).includes(u), checked_in: (q.checked || []).includes(u) ? new Date().toISOString() : null, profile: db.profiles[u] })).filter(m => m.profile); },
      async qMessages(id) { await wait(); return [...(db.quedadas.find(x => x.id === id)?.msgs || [])]; },
      async qUnread(since) { return db.quedadas.filter(q => q.members.includes(meId())).flatMap(q => (q.msgs || []).filter(m => m.sender !== meId() && m.created_at > since).map(m => ({ id: m.id, quedada_id: q.id, created_at: m.created_at }))); },
      async qSend(id, body) {
        const q = db.quedadas.find(x => x.id === id), m = { id: uid(), quedada_id: id, sender: meId(), body, created_at: new Date().toISOString() };
        q.msgs.push(m); save();
        const o = q.members.find(u => u !== meId() && db.profiles[u]?.demo);
        if (o) setTimeout(() => { const r = { id: uid(), quedada_id: id, sender: o, body: '¡Genial! Allí estaré 💪', created_at: new Date().toISOString() }; q.msgs.push(r); save(); listeners.forEach(l => l[3] && l[3]('msg', r)); }, 1300);
        return m;
      },

      subscribe(onMessage, onMatch, onReact, onQ) { const l = [onMessage, onMatch, onReact, onQ]; listeners.push(l); return () => { listeners = listeners.filter(x => x !== l); }; }
    };
  }

  window.api = real ? supabaseApi() : demoApi();
})();

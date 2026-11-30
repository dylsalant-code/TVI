/* TVI Hoops community backend adapter.
   Live mode: Supabase (set SUPABASE_URL + SUPABASE_ANON_KEY in config.js, run supabase/schema.sql).
   Preview mode: same interface, saved only in this browser, so the pages work before setup. */
(function (root) {
  "use strict";
  const CFG = root.TVI_CONFIG || {};
  const BAD = ["fuck", "shit", "bitch", "cunt", "nigg", "fag", "retard", "kys"];
  function screen(text) {
    const t = String(text || "").toLowerCase();
    if (BAD.some((w) => t.includes(w))) return "Keep it clean: that post has language we don't allow.";
    if ((t.match(/https?:\/\//g) || []).length > 2) return "Too many links in one post.";
    return null;
  }

  // ------------------------------------------------------------------ preview (local) adapter
  function previewAdapter() {
    const KEY = "tvih-community";
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
    const db = load() || { me: null, threads: [], comments: [], options: [], pollVotes: {}, threadVotes: {} };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
    const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const decorate = (t) => ({
      ...t, handle: db.me ? db.me.handle : "you",
      score: db.threadVotes[t.id] || 0,
      comment_count: db.comments.filter((c) => c.thread_id === t.id).length,
      poll_count: db.pollVotes[t.id] ? 1 : 0,
    });
    return {
      mode: "preview",
      async init() { return db.me; },
      onChange() {},
      async signIn() { return { preview: true }; },
      async signOut() { db.me = null; save(); },
      async setHandle(handle) { if (!/^[A-Za-z0-9_]{3,20}$/.test(handle)) throw new Error("Handle: 3–20 letters, numbers or _"); db.me = { id: "local", handle, is_admin: true }; save(); return db.me; },
      me: () => db.me,
      async feed({ kind } = {}) { return db.threads.filter((t) => !kind || t.kind === kind).map(decorate).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)); },
      async thread(tid) {
        const t = db.threads.find((x) => x.id === tid); if (!t) return null;
        const options = db.options.filter((o) => o.thread_id === tid).map((o) => ({ ...o, votes: db.pollVotes[tid] === o.id ? 1 : 0 }));
        const comments = db.comments.filter((c) => c.thread_id === tid).map((c) => ({ ...c, handle: db.me ? db.me.handle : "you" }));
        return { thread: decorate(t), options, comments, myPoll: db.pollVotes[tid] || null, myVote: db.threadVotes[tid] || 0 };
      },
      async createThread({ kind, title, body, payload, options }) {
        const err = screen(title + " " + body); if (err) throw new Error(err);
        if (!db.me) throw new Error("Pick a handle first");
        const t = { id: id(), kind, title, body: body || "", payload: payload || {}, created_at: new Date().toISOString(), author: "local" };
        db.threads.push(t);
        (options || []).filter(Boolean).forEach((label, i) => db.options.push({ id: id(), thread_id: t.id, label, position: i }));
        save(); return t.id;
      },
      async comment(tid, body) { const err = screen(body); if (err) throw new Error(err); if (!db.me) throw new Error("Pick a handle first"); db.comments.push({ id: id(), thread_id: tid, body, created_at: new Date().toISOString(), author: "local" }); save(); },
      async votePoll(tid, oid) { db.pollVotes[tid] = oid; save(); },
      async voteThread(tid, v) { db.threadVotes[tid] = db.threadVotes[tid] === v ? 0 : v; save(); },
      async report() { return true; },
      async reports() { return []; },
      async setHidden() {}, async remove(type, rid) {
        if (type === "thread") { db.threads = db.threads.filter((t) => t.id !== rid); db.comments = db.comments.filter((c) => c.thread_id !== rid); }
        else db.comments = db.comments.filter((c) => c.id !== rid);
        save();
      },
    };
  }

  // ------------------------------------------------------------------ Supabase adapter
  function liveAdapter(sb) {
    let me = null, session = null;
    const listeners = [];
    async function loadMe() {
      const { data } = await sb.auth.getSession(); session = data.session;
      if (!session) { me = null; return null; }
      const r = await sb.from("profiles").select("id, handle, is_admin, banned").eq("id", session.user.id).maybeSingle();
      me = r.data ? r.data : { id: session.user.id, handle: null, is_admin: false };
      return me;
    }
    const need = () => { if (!session) throw new Error("Sign in first"); if (!me || !me.handle) throw new Error("Pick a handle first"); };
    const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
    sb.auth.onAuthStateChange(async () => { await loadMe(); listeners.forEach((f) => f(me)); });
    return {
      mode: "live",
      init: loadMe,
      onChange(f) { listeners.push(f); },
      async signIn(email) {
        const r = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: CFG.SITE_URL || location.href.split("#")[0] } });
        if (r.error) throw new Error(r.error.message); return { sent: true };
      },
      async signOut() { await sb.auth.signOut(); me = null; },
      async setHandle(handle) {
        if (!session) throw new Error("Sign in first");
        if (!/^[A-Za-z0-9_]{3,20}$/.test(handle)) throw new Error("Handle: 3–20 letters, numbers or _");
        const r = await sb.from("profiles").insert({ id: session.user.id, handle });
        if (r.error) throw new Error(/duplicate|unique/i.test(r.error.message) ? "That handle is taken" : r.error.message);
        return loadMe();
      },
      me: () => me,
      async feed({ kind } = {}) {
        let q = sb.from("thread_feed").select("*").order("created_at", { ascending: false }).limit(60);
        if (kind) q = q.eq("kind", kind);
        return ok(await q);
      },
      async thread(tid) {
        const t = ok(await sb.from("thread_feed").select("*").eq("id", tid).maybeSingle());
        if (!t) return null;
        const options = ok(await sb.from("poll_options").select("id, label, position").eq("thread_id", tid).order("position"));
        const votes = ok(await sb.from("poll_votes").select("option_id, voter").eq("thread_id", tid));
        options.forEach((o) => (o.votes = votes.filter((v) => v.option_id === o.id).length));
        const comments = ok(await sb.from("comments").select("id, body, created_at, author, profiles(handle)").eq("thread_id", tid).order("created_at"))
          .map((c) => ({ ...c, handle: c.profiles ? c.profiles.handle : "fan" }));
        let myPoll = null, myVote = 0;
        if (me) {
          myPoll = (votes.find((v) => v.voter === me.id) || {}).option_id || null;
          const mv = ok(await sb.from("thread_votes").select("value").eq("thread_id", tid).eq("voter", me.id).maybeSingle());
          myVote = mv ? mv.value : 0;
        }
        return { thread: t, options, comments, myPoll, myVote };
      },
      async createThread({ kind, title, body, payload, options }) {
        need(); const err = screen(title + " " + body); if (err) throw new Error(err);
        const t = ok(await sb.from("threads").insert({ author: me.id, kind, title, body: body || "", payload: payload || {} }).select("id").single());
        const opts = (options || []).filter(Boolean).map((label, i) => ({ thread_id: t.id, label, position: i }));
        if (opts.length) ok(await sb.from("poll_options").insert(opts));
        return t.id;
      },
      async comment(tid, body) { need(); const err = screen(body); if (err) throw new Error(err); ok(await sb.from("comments").insert({ thread_id: tid, author: me.id, body })); },
      async votePoll(tid, oid) { need(); ok(await sb.from("poll_votes").upsert({ thread_id: tid, option_id: oid, voter: me.id }, { onConflict: "thread_id,voter" })); },
      async voteThread(tid, v) {
        need();
        const cur = ok(await sb.from("thread_votes").select("value").eq("thread_id", tid).eq("voter", me.id).maybeSingle());
        if (cur && cur.value === v) ok(await sb.from("thread_votes").delete().eq("thread_id", tid).eq("voter", me.id));
        else ok(await sb.from("thread_votes").upsert({ thread_id: tid, voter: me.id, value: v }, { onConflict: "thread_id,voter" }));
      },
      async report(type, tid, reason) { need(); const r = await sb.from("reports").insert({ target_type: type, target_id: tid, reporter: me.id, reason: reason || "" }); if (r.error && !/duplicate/i.test(r.error.message)) throw new Error(r.error.message); return true; },
      async reports() { return me && me.is_admin ? ok(await sb.from("reports").select("*").order("created_at", { ascending: false }).limit(100)) : []; },
      async setHidden(type, tid, hidden) { ok(await sb.from(type === "thread" ? "threads" : "comments").update({ hidden }).eq("id", tid)); },
      async remove(type, tid) { ok(await sb.from(type === "thread" ? "threads" : "comments").delete().eq("id", tid)); },
    };
  }

  function create() {
    if (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && root.supabase && root.supabase.createClient) {
      try { return liveAdapter(root.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY)); } catch (e) { console.warn("Supabase init failed", e); }
    }
    return previewAdapter();
  }
  root.TVICommunity = { create, screen };
})(window);

// Dai dati di Hommet a quello che ogni riquadro mostra. Le funzioni T, src, heroParts… sono quelle di ../../static/app.js.
// From Hommet's data to what each card shows. T, src, heroParts… are the ones in ../../static/app.js.
/* global D, T, dec, num, hhmm, pad, src, monitors, cleanMon, blockers, kumaBlind, heroParts, journalHeadline, isActive, WIDGETS, WIDGET_LINK, forecast, since, ago, when, tib, health, gbs, eventText, plural, DAYS, MONTHS, and */

const box = document.createElement("div");
export const plain = html => { box.innerHTML = String(html ?? "").replace(/<br>/g, " "); const t = box.textContent.replace(/\s+/g, " ").trim(); box.textContent = ""; return t; };
const localRestarts = {};
export const markRestart = app => { localRestarts[app] = Date.now() / 1000; };

// Che cosa non va, e in quale riquadro. bad = rosso, wait = ambra
// What is wrong, and in which card. bad = red, wait = amber
export function house() {
  const p = heroParts(), issues = {}, now = Date.now() / 1000;
  // riavviato da poco: da qui (orologio di questo dispositivo) o dal server (orologio del server) / restarted just now: from here (this device's clock) or by the server (server's clock)
  Object.keys(localRestarts).forEach(k => { if (!p.down.some(x => x.truenas === k)) delete localRestarts[k]; });
  const trying = x => { const s = (D.riavvii || {})[x.truenas] || 0; return now - (localRestarts[x.truenas] || 0) < 180 || ((D.ts || now) - s < 180 && s >= (x.giu_da || 0)); };
  const restarting = p.down.length > 0 && !p.dg && p.down.every(x => x.truenas && trying(x));
  if (p.down.length) issues.svc = restarting || (p.dg && p.dg.d.tipo === "riavvio") ? "wait" : "bad";
  else if (kumaBlind()) issues.svc = "wait";
  if (p.bakKo.length) issues.bak = "bad";
  if (p.gravi.length || (isActive("nas") && src("truenas").err)) issues.nas = "wait";
  if (blockers().some(x => !x.ok)) issues.adg = blockers().some(x => x.ok) ? "wait" : "bad";
  const order = ["svc", "bak", "nas", "adg"].filter(k => issues[k] && isActive(k));
  const focus = order.find(k => issues[k] === "bad") || order[0] || null;
  const state = focus ? issues[focus] : "ok";
  const who = D.persona || "";
  const waiting = isActive("svc") && !src("kuma").data;
  let title, sub;
  if (restarting) { title = p.down.length === 1 ? T(`${p.down[0].nome} sta ripartendo.`, `${p.down[0].nome} is restarting.`) : T("Le app stanno ripartendo.", "Apps are restarting."); sub = T("Diventa verde appena risponde.", "It turns green as soon as it responds."); }
  else if (state !== "ok") {
    title = !p.down.length && !p.bakKo.length && !kumaBlind() && !p.gravi.length && issues.nas ? T("Il NAS non si raggiunge.", "The NAS is unreachable.") : plain(journalHeadline(p));
    sub = p.dg ? (p.down.length > 1 ? T(`${p.down.length} servizi non rispondono, per la stessa causa.`, `${p.down.length} services are down, for the same reason.`) : "") : title.startsWith(T("Il NAS non", "The NAS is un")) ? T("I servizi però rispondono.", "The services are responding though.") : plain(p.msg);
  } else if (waiting) { title = who ? T(`Ciao, ${who}.`, `Hi, ${who}.`) : T("Un momento.", "One moment."); sub = plain(p.msg); }
  else {
    title = who ? T(`Tutto a\u00a0posto, ${who}.`, `All good, ${who}.`) : T("Tutto a\u00a0posto.", "All good.");
    const m = monitors(), on = m.filter(x => x.stato === 1 || x.stato === 3).length, b = backups();
    sub = [m.length ? T(`${on} servizi su ${m.length} rispondono`, `${on} of ${m.length} services responding`) : "", b.recent ? T("backup di stanotte riuscito", "last night's backup done") : ""].filter(Boolean).join(", ");
    sub = sub ? sub + "." : plain(p.msg);
  }
  return { p, issues, focus, state, title, sub, restarting };
}

function backups() {
  const list = ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
  return { list, recent: list.length > 0 && list.every(a => a.stato === "SUCCESS" && a.fine && Date.now() / 1000 - a.fine < 36 * 3600) };
}
const missing = (s, name) => (s.err ? { say: T(`${name} non risponde`, `${name} is not responding`), line: s.err } : { line: T("In attesa dei dati…", "Waiting for data…") });
const stale = s => (s.data && s.err ? T(`Dati di ${since(s.at)} fa`, `Data from ${since(s.at)} ago`) : "");

/* Ogni riquadro: { title, big | say, unit, line, rows: [{ a, sub, b, tone, href, act }], cells, bars, note, link, linkName } */
const M = {
  svc() {
    const s = src("kuma"), m = monitors();
    if (!m.length) return { title: T("Servizi", "Services"), ...missing(s, "Uptime Kuma") };
    const on = m.filter(x => x.stato === 1 || x.stato === 3).length;
    return { title: T("Servizi", "Services"), big: on, unit: T(`su ${m.length} rispondono`, `of ${m.length} responding`), linkName: "Uptime Kuma", note: stale(s),
      mons: m.map(x => ({ nome: cleanMon(x.nome), stato: x.stato, up: x.uptime24 == null ? "–" : x.uptime24 >= .9995 ? "100%" : dec(x.uptime24 * 100, 1) + "%", storia: x.storia || [] })).sort((a, b) => (a.stato === 0 ? 0 : 1) - (b.stato === 0 ? 0 : 1)) };
  },
  adg() {
    const all = blockers(), title = T("Pubblicità bloccate", "Ads blocked"), s = src("adguard").data || src("adguard").err ? src("adguard") : src("pihole");
    if (!all.length) return { title, ...missing(s, "AdGuard / Pi-hole") };
    const ok = all.filter(x => x.ok), ko = all.filter(x => !x.ok), sum = k => ok.reduce((a, i) => a + (i[k] || 0), 0);
    const b = Array(24).fill(0), tops = {};
    ok.forEach(i => { const h = i.ore_bloccate || []; h.forEach((v, j) => { if (24 - h.length + j >= 0) b[24 - h.length + j] += v; }); (i.top_bloccati || []).forEach(([k, v]) => { tops[k] = (tops[k] || 0) + v; }); });
    const req = sum("richieste"), blk = sum("bloccate");
    return { title, big: blk, unit: T(`su ${num(req)} richieste, il ${req ? dec(blk / req * 100, 0) : 0}%`, `of ${num(req)} queries, ${req ? dec(blk / req * 100, 0) : 0}%`), bars: b,
      warn: ko.length ? T(`${and(ko.map(x => x.nome))} non ${ko.length > 1 ? "rispondono" : "risponde"}`, `${and(ko.map(x => x.nome))} ${ko.length > 1 ? "are" : "is"} not responding`) : "",
      rows: Object.entries(tops).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => ({ a: k.replace(/^www\./, ""), b: num(v) })), linkName: "AdGuard", note: stale(s) };
  },
  nas() {
    const s = src("truenas"), t = s.data, sc = src("scrutiny").data;
    if (!t) return { title: "NAS", ...missing(s, "TrueNAS") };
    const used = tib(t.usato), tot = tib(t.totale), disks = (sc && sc.dischi) || [];
    const fc = plain(forecast(t.previsione)), up = t.acceso_da == null ? "–" : since(Date.now() / 1000 - t.acceso_da);
    return { title: t.nome || "NAS", big: used, d: 1, unit: tot != null ? T(`TiB su ${dec(tot, 1)}`, `TiB of ${dec(tot, 1)}`) : "TiB", share: used && tot ? used / tot : 0, used, tot, fc, grows: t.previsione && t.previsione.stato === "cresce" && !!used && !!tot,
      line: [sc && sc.temp_max ? T(`Dischi ${sc.temp_max}°`, `Disks ${sc.temp_max}°`) : "", T(`acceso da ${up}`, `up ${up}`)].filter(Boolean).join(", "),
      metrics: [[T("Dischi", "Disks"), sc && sc.temp_max ? sc.temp_max + "°" : "–"], [T("Carico", "Load"), t.carico != null ? dec(t.carico, 2) : "–"], [T("Acceso da", "Uptime"), up]],
      disks: disks.map(x => ({ nome: x.nome, temp: x.temp, bad: !!x.stato })), warn: t.allarmi.length ? t.allarmi[0].testo + (t.allarmi.length > 1 ? T(` e altri ${t.allarmi.length - 1}`, ` and ${t.allarmi.length - 1} more`) : "") : "", linkName: "TrueNAS", note: stale(s) };
  },
  dev() {
    const s = src("dispositivi"), title = T("Dispositivi", "Devices");
    if (!s.data) return { title, ...missing(s, title) };
    const l = s.data.lista;
    return { title, big: l.filter(x => x.online).length, unit: T(`su ${l.length} accesi`, `of ${l.length} on`), dense: true, rows: l.map(x => {
      const h = health(x);
      return { a: x.nome, sub: x.online && h.html ? plain(h.html) : x.descr || "", b: x.online ? (x.temp != null ? x.temp + "°" : T("acceso", "on")) : x.online === false ? T("spento", "off") : "?", tone: x.online && h.warn.length ? "wait" : x.online === false ? "dim" : "",
        act: x.wol && !x.online ? { kind: "wake", id: x.id } : x.online && x.spegni ? { kind: "off", id: x.id } : null };
    }) };
  },
  bak() {
    const s = src("backup"), { list, recent } = backups();
    if (!s.data) return { title: "Backup", ...missing(s, "Backup") };
    if (!list.length) return { title: "Backup", say: T("Nessun backup in cloud", "No cloud backups"), line: "" };
    const ko = list.filter(a => a.stato === "FAILED" || a.stato === "ABORTED"), run = list.some(a => a.stato === "RUNNING"), hz = src("hetzner").data;
    const next = list.filter(a => a.orario != null).map(a => `${pad(a.orario)}:${pad(a.minuto || 0)}`).join(T(" e ", " and "));
    return { title: "Backup", say: ko.length ? T("Un backup non è riuscito", "A backup failed") : run ? T("Backup in corso", "Backup running") : recent ? T("Stanotte è stato salvato tutto", "Everything was saved last night") : T("Nessun backup recente", "No recent backup"),
      line: next ? T(`Prossimi: ${next}`, `Next: ${next}`) : "", linkName: "TrueNAS", note: stale(s),
      rows: list.map(a => { const t = a.inizio || a.fine; return { a: a.nome, sub: t ? when(t) : T("mai eseguito", "never run"), b: a.stato === "SUCCESS" ? (a.durata_s ? `${Math.max(1, Math.round(a.durata_s / 60))} min` : "ok") : a.stato === "RUNNING" ? T("in corso", "running") : a.stato ? T("errore", "error") : "–", tone: a.stato === "FAILED" || a.stato === "ABORTED" ? "bad" : "", cells: (a.storia || []).length ? Array.from({ length: 14 }, (_, i) => { const h = a.storia[a.storia.length - 14 + i]; return h ? (h.ok ? 1 : 0) : null; }) : null }; }),
      space: hz && hz.configurato && hz.usato != null && hz.totale ? { share: Math.min(1, hz.usato / hz.totale), text: `${gbs(hz.usato)} ${T("di", "of")} ${gbs(hz.totale, true)}`, fc: plain(forecast(hz.previsione)) } : null };
  },
  act() {
    const ev = (D.eventi || []).slice(0, 12), title = T("Attività", "Activity");
    if (!ev.length) return { title, line: T("Ancora niente da segnalare.", "Nothing to report yet.") };
    return { title, say: eventText(ev[0]), line: when(ev[0].t), list: true, rows: ev.map(e => ({ a: eventText(e), b: when(e.t), tone: e.tipo === "errore" ? "bad" : "" })) };
  },
  cal() {
    const s = src("calendario"), title = T("Appuntamenti", "Calendar");
    if (!s.data) return { title, ...missing(s, title) };
    const all = s.data.eventi.length ? s.data.eventi : s.data.prossimo ? [s.data.prossimo] : [];
    if (!all.length) return { title, line: T(`Niente nei prossimi ${s.data.giorni || 10} giorni.`, `Nothing in the next ${s.data.giorni || 10} days.`) };
    const today = new Date().setHours(0, 0, 0, 0);
    const lab = e => { const d = new Date(e.inizio), n = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / 864e5); return (n <= 0 ? T("oggi", "today") : n === 1 ? T("domani", "tomorrow") : n < 7 ? DAYS()[d.getDay()] : `${d.getDate()} ${MONTHS()[d.getMonth()]}`) + (e.tutto_il_giorno ? "" : ` ${hhmm(d)}`); };
    return { title, say: all[0].titolo, line: lab(all[0]), list: true, rows: all.map(e => ({ a: e.titolo, b: lab(e) })), linkName: T("calendario", "calendar"), note: stale(s) };
  },
  doc() {
    const s = src("paperless"), title = T("Documenti", "Documents");
    if (!s.data) return { title, ...missing(s, "Paperless") };
    const l = s.data.documenti || [], w = x => (x.data ? ago(Date.parse(x.data) / 1000) : "");
    if (!l.length) return { title, line: T("Nessun documento.", "No documents.") };
    return { title, say: l[0].titolo, line: w(l[0]), list: true, rows: l.map(x => ({ a: x.titolo, b: w(x), href: x.link })), linkName: "Paperless", note: stale(s) };
  },
  rss() {
    const s = src("rss"), title = D.titolo_rss || T("Notizie", "News");
    if (!s.data) return { title, ...missing(s, "Feed") };
    const l = s.data.articoli || [];
    if (!l.length) return { title, line: T("Nessuna notizia.", "No news.") };
    return { title, say: l[0].titolo, line: l[0].fonte, list: true, rows: l.slice(0, 14).map(x => ({ a: x.titolo, sub: [x.fonte, x.data ? ago(x.data) : ""].filter(Boolean).join(", "), href: x.link, ext: true })), note: stale(s) };
  },
  pve() {
    const s = src("proxmox"), d = s.data;
    if (!d) return { title: "Proxmox", ...missing(s, "Proxmox") };
    const pc = (a, b) => (a != null && b ? Math.round(100 * a / b) + "%" : "–"), offN = d.nodi.filter(n => !n.online);
    return { title: "Proxmox", big: d.guest.filter(g => g.acceso).length, unit: T(`su ${d.guest.length} accese`, `of ${d.guest.length} running`), warn: offN.length ? T(`${and(offN.map(n => n.nome))} spento`, `${and(offN.map(n => n.nome))} offline`) : "", linkName: "Proxmox", note: stale(s),
      rows: [...d.nodi.filter(n => n.online).map(n => ({ a: n.nome, sub: `CPU ${n.cpu != null ? Math.round(n.cpu * 100) : "–"}%, RAM ${pc(n.ram, n.ram_tot)}, ${T("disco", "disk")} ${pc(n.disco, n.disco_tot)}`, b: "" })), ...d.guest.map(g => ({ a: g.nome, sub: g.acceso ? `CPU ${g.cpu != null ? Math.round(g.cpu * 100) : "–"}%, RAM ${pc(g.ram, g.ram_tot)}` : "", b: g.acceso ? T("accesa", "on") : T("spenta", "off"), tone: g.acceso ? "" : "dim" }))] };
  },
  ha() {
    const s = src("homeassistant"), d = s.data;
    if (!d) return { title: "Home Assistant", ...missing(s, "Home Assistant") };
    const base = { title: "Home Assistant", linkName: "Home Assistant", note: stale(s) };
    if (d.entita) { const rows = d.entita.map(x => ({ a: x.nome, b: plain(haState(x)) })); return { ...base, big: rows[0] ? rows[0].b : "–", unit: rows[0] ? rows[0].a : "", dense: true, rows }; }
    const r = d.riepilogo;
    return { ...base, big: r.luci.length, unit: r.luci.length === 1 ? T("luce accesa", "light on") : T("luci accese", "lights on"), line: r.luci.slice(0, 3).join(", "), rows: [{ a: T("In casa", "At home"), b: r.persone ? `${r.persone_casa.length}/${r.persone}` : "–" }, { a: T("Accesi", "On"), b: String(r.accesi) }, { a: T("Non disponibili", "Unavailable"), b: String(r.non_disponibili) }, ...r.luci.map(x => ({ a: x, b: T("accesa", "on") }))] };
  },
};
/* global haState, customVal */
function custom(id) {
  const c = (D.custom || []).find(x => x.id === id) || {}, x = ((src("custom").data || {})[id]);
  if (!x) return { title: c.nome, line: T("In attesa dei dati…", "Waiting for data…") };
  const v = (x.valori || []).map(o => ({ a: o.etichetta, b: plain(customVal(o.valore)) + (o.unita ? ` ${o.unita}` : "") }));
  if (!v.length) return { title: c.nome, line: x.err || "–" };
  return { title: c.nome, big: plain(customVal(x.valori[0].valore)), unit: [x.valori[0].unita, x.valori[0].etichetta].filter(Boolean).join(" "), rows: v.slice(1), linkName: c.nome, note: x.ok ? "" : T("Dati vecchi", "Old data") };
}
export function card(id) {
  let m;
  try { m = M[id] ? M[id]() : custom(id); }
  catch (e) { console.error(e); m = { title: WIDGETS[id] ? WIDGETS[id][0]() : id, line: T("Dati non leggibili.", "Can't read this data.") }; }
  m.link = (WIDGET_LINK[id] && WIDGET_LINK[id]()) || null;
  return m;
}

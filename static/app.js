"use strict";
const ICON_CDN = "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/";
const ROUTER = '<svg viewBox="0 0 24 24" fill="none" stroke="#3a3833" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.01M11 16.5h.01M8 9a6 6 0 0 1 8 0M5.5 6.5a10 10 0 0 1 13 0"/></svg>';
const POWER = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>';
const SEARCH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const EDIT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
const THEME_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>';
const GEAR_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

// ------------------------------------------------------------ lingua / language
let LANG = (() => { try { return localStorage.getItem("hommet_lang") || ((navigator.language || "").startsWith("it") ? "it" : "en"); } catch (e) { return "en"; } })();
const T = (it, en) => (LANG === "en" ? en : it);
function setLang(l) { LANG = l === "en" ? "en" : "it"; try { localStorage.setItem("hommet_lang", LANG); } catch (e) {} document.documentElement.lang = LANG; translateStatic(); }
const MONTHS = () => T(["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"], ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
const MONTHS_L = () => T(["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"], ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);
const DAYS = () => T(["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"], ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
function translateStatic() {
  const tab = document.querySelectorAll("#tab a span.tl");
  const names = [T("Casa", "Home"), T("App", "Apps"), T("Attività", "Activity")];
  tab.forEach((s, i) => { s.textContent = names[i]; });
}

let D = null;          // ultimi dati / latest data
let firstRender = true;
const LAST_SEEN_KEY = "hommet_ultima_visita";
let lastSeen = 0;
try { lastSeen = +localStorage.getItem(LAST_SEEN_KEY) || 0; } catch (e) {}

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = n => (n == null ? "–" : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, T(".", ",")));
const dec = (n, d = 1) => (n == null ? "–" : Number(n).toLocaleString(T("it-IT", "en-GB"), { minimumFractionDigits: d, maximumFractionDigits: d }));
const pad = n => String(n).padStart(2, "0");
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const src = k => (D && D.fonti[k]) || {};
const plural = (n, one, many) => (n === 1 ? one : many.replace("#", n));

function since(ts) {
  const m = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
  if (m < 1) return T("meno di un minuto", "less than a minute");
  if (m < 60) return plural(m, T("1 minuto", "1 minute"), T("# minuti", "# minutes"));
  const h = Math.round(m / 60);
  if (h < 24) return plural(h, T("1 ora", "1 hour"), T("# ore", "# hours"));
  const g = Math.round(h / 24);
  return plural(g, T("1 giorno", "1 day"), T("# giorni", "# days"));
}
function ago(ts) {
  const s = Date.now() / 1000 - ts;
  if (s < 3600) return T(`${Math.max(1, Math.round(s / 60))} min fa`, `${Math.max(1, Math.round(s / 60))} min ago`);
  if (s < 86400) { const h = Math.round(s / 3600); return plural(h, T("1 ora fa", "1 hour ago"), T("# ore fa", "# hours ago")); }
  const d = new Date(ts * 1000);
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return T("ieri", "yesterday");
  return T(`${d.getDate()} ${MONTHS_L()[d.getMonth()]}`, `${MONTHS_L()[d.getMonth()]} ${d.getDate()}`);
}
function when(ts) {
  const d = new Date(ts * 1000), today = new Date(), y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return hhmm(d);
  if (d.toDateString() === y.toDateString()) return `${T("ieri", "yesterday")} ${hhmm(d)}`;
  return `${d.getDate()} ${MONTHS()[d.getMonth()]} ${hhmm(d)}`;
}
function uptime(sec) {
  if (sec == null) return "–";
  const g = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600);
  return g ? `${g} ${T("g", "d")} ${h} h` : `${h} h`;
}
const tib = b => (b == null ? null : b / 1024 ** 4);
function longDate(n) {
  return T(`${DAYS()[n.getDay()]} ${n.getDate()} ${MONTHS_L()[n.getMonth()]}`, `${DAYS()[n.getDay()]}, ${MONTHS_L()[n.getMonth()]} ${n.getDate()}`) + ` · ${hhmm(n)}`;
}

// ------------------------------------------------------------ stato servizi / service status
function monitors() { return (src("kuma").data || {}).monitor || []; }
const norm = x => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const cleanMon = n => String(n || "").replace(/^(HTTPS?|DNS|Ping|TCP|Keyword)\s+/i, "");
const isMonitor = (m, n) => norm(m.nome) === n || norm(cleanMon(m.nome)) === n;
function findMonitor(name) {
  const n = norm(name);
  if (!n) return null;
  // prima il nome uguale, poi quello che lo contiene (come find_monitor in server.py) / exact name first, then one that contains it
  return monitors().find(m => isMonitor(m, n)) || monitors().find(m => norm(m.nome).includes(n)) || null;
}
function blockers() { return [...((src("adguard").data || {}).istanze || []), ...((src("pihole").data || {}).istanze || [])]; }
function allApps() { return (D.app || []).flatMap(g => g.app); }
function downList() {
  return monitors().filter(m => m.stato === 0).map(m => {
    const named = allApps().filter(a => norm(a.monitor));
    const app = named.find(a => isMonitor(m, norm(a.monitor))) || named.find(a => norm(m.nome).includes(norm(a.monitor)));
    return { nome: app ? app.nome : cleanMon(m.nome), url: app && app.url, giu_da: m.giu_da, truenas: app && app.truenas };
  });
}
// Uptime Kuma non risponde da più di 5 minuti: non possiamo dire che va tutto bene
// Uptime Kuma has been unreachable for over 5 minutes: we can't say all is well
function kumaBlind() { const s = src("kuma"); return isActive("svc") && !!s.err && (!s.data || Date.now() / 1000 - s.at > 300); }
const and = arr => (arr.length < 2 ? arr.join("") : arr.slice(0, -1).join(", ") + T(" e ", " and ") + arr.at(-1));

// ------------------------------------------------------------ pezzi di pagina / page parts
function card(id, title, right, body, cls = "") {
  return `<section class="card ${cls}" id="${id}"><div class="ch"><span class="eyebrow">${title}</span>${right || ""}</div>${body}</section>`;
}
function errBox(s, label) {
  if (s.data) return s.err ? `<div class="stale">${T(`Dati di ${since(s.at)} fa`, `Data from ${since(s.at)} ago`)} · ${esc(s.err)}</div>` : "";
  if (s.err) return `<div class="err">${T(`${label} non disponibile`, `${label} unavailable`)}: ${esc(s.err)}</div>`;
  return `<div class="empty">${T("In attesa dei dati…", "Waiting for data…")}</div>`;
}

function greeting(h) {
  if (h >= 5 && h < 13) return T("Buongiorno", "Good morning");
  if (h >= 13 && h < 18) return T("Buon pomeriggio", "Good afternoon");
  if (h >= 18 && h < 23) return T("Buonasera", "Good evening");
  return T("Buonanotte", "Good night");
}

// versione di Hommet accanto al nome, in ogni tema / Hommet version next to the name, in every theme
const verTag = () => (D.versione ? `<small class="ver" title="${T("Versione di Hommet", "Hommet version")}">v${esc(D.versione)}</small>` : "");

function renderTop() {
  const t = src("truenas");
  let right = "";
  if (isActive("nas")) {
    if (t.data && !t.err) right = `<span class="dot"></span>${esc(t.data.nome)} · ${T("acceso da", "up for")} ${since(Date.now() / 1000 - t.data.acceso_da)}`;
    else if (t.err) right = `<span class="dot bad"></span>${T("NAS non raggiungibile", "NAS unreachable")}`;
    else right = `<span class="dot"></span>…`;
  }
  const parts = (D.nome || "Hommet").split(" ");
  const brand = parts.length > 1 ? `${esc(parts[0])} <em>${esc(parts.slice(1).join(" "))}</em>` : esc(D.nome || "Hommet");
  return `<div class="top" id="top"><div class="brand">${brand}${verTag()}</div>
    <form class="search" id="cerca" autocomplete="off">${SEARCH}<input id="q" placeholder="${T("Cerca su Google o tra le app", "Search Google or your apps")}" enterkeyhint="search"><kbd>/</kbd></form>
    <div class="nasok">${right}</div><button class="edbtn" data-edit title="${T("Modifica la disposizione", "Edit layout")}">${EDIT_ICON}</button><button class="edbtn" data-theme-next title="${T("Cambia tema", "Switch theme")}">${THEME_ICON}</button><button class="edbtn" data-settings title="${T("Impostazioni", "Settings")}">${GEAR_ICON}</button></div>`;
}

// Più servizi giù per la stessa causa: la trova il server (diagnose in server.py), qui la diciamo a parole
// Several services down for the same reason: the server finds it (diagnose in server.py), here we put it in words
function diagnosis() {
  const d = D.diagnosi;
  if (!d || kumaBlind()) return null;
  const set = new Set(d.monitor || []), mons = monitors().filter(m => m.stato === 0);
  const names = downList().filter((x, i) => set.has(mons[i].nome) && !(d.nas && /^(truenas|nas)$/i.test(x.nome))).map(x => x.nome);
  const others = downList().filter((x, i) => !set.has(mons[i].nome)).map(x => x.nome);
  if (!mons.some(m => set.has(m.nome))) return null; // nel frattempo sono tornati / they came back meanwhile
  const b = x => `<b>${esc(x)}</b>`, i = x => `<i>${x}</i>`;
  const who = d.nas ? T("il NAS", "the NAS") : esc(d.nome), Who = d.nas ? T("Il NAS", "The NAS") : esc(d.nome);
  const list = names.length > 4 ? T(`${names.length} servizi`, `${names.length} services`) : and(names.map(b));
  const many = names.length > 1;
  const rest = others.length ? T(` Non ${others.length > 1 ? "rispondono" : "risponde"} neanche ${and(others.map(b))}.`, ` ${and(others.map(b))} ${others.length > 1 ? "are" : "is"} down too.`) : "";
  const out = { d, who };
  if (d.tipo === "rete") {
    out.msg = T(`Probabilmente è <b>la rete di casa</b>, non i singoli servizi: controlla router, switch e cavi. Non ${many ? "rispondono" : "risponde"} ${list}.`,
      `It's probably <b>your home network</b>, not the single services: check router, switch and cables. ${list} ${many ? "are" : "is"} not responding.`);
    out.title = T(`La rete di casa ${i("non va.")}`, `The home network ${i("is down.")}`);
    out.word = T("La rete<br>non va.", "Network<br>is down.");
    out.row = T("probabilmente è la rete di casa", "probably the home network");
  } else if (d.tipo === "spento") {
    out.msg = T(`Probabilmente è <b>${who}</b>: è spento o scollegato dalla rete.`, `It's probably <b>${who}</b>: it is off or disconnected from the network.`)
      + (names.length ? T(` Per questo non ${many ? "rispondono" : "risponde"} ${list}.`, ` That's why ${list} ${many ? "are" : "is"} not responding.`) : "");
    out.title = T(`${Who} ${i("non risponde.")}`, `${Who} ${i("is down.")}`);
    out.word = T(`${Who}<br>non risponde.`, `${Who}<br>is down.`);
    out.row = T(`probabilmente è ${who}`, `probably ${who}`);
  } else if (d.tipo === "riavvio") {
    out.msg = T(`<b>${Who}</b> si è riavviato da ${since(d.da)} e le app stanno ripartendo: ${list}. Di solito bastano pochi minuti.`,
      `<b>${Who}</b> restarted ${since(d.da)} ago and its apps are starting again: ${list}. It usually takes a few minutes.`);
    out.title = T(`${Who} ${i("sta ripartendo.")}`, `${Who} ${i("is restarting.")}`);
    out.word = T(`${Who}<br>riparte.`, `${Who}<br>is restarting.`);
    out.row = T(`${who} si è appena riavviato`, `${who} has just restarted`);
  } else {
    out.msg = T(`Probabilmente è <b>${who}</b>, non le singole app: ${list} non rispondono e stanno tutte lì. ${Who} però è acceso.`,
      `It's probably <b>${who}</b>, not the single apps: ${list} are down and all run there. ${Who} itself is on.`);
    out.title = T(`${Who} ${i("ha un problema.")}`, `${Who} ${i("has a problem.")}`);
    out.word = d.nas ? T("Problema<br>sul NAS.", "Trouble on<br>the NAS.") : T(`Problema su<br>${esc(d.nome)}.`, `Trouble on<br>${esc(d.nome)}.`);
    out.row = T(`probabilmente è ${who}`, `probably ${who}`);
  }
  out.msg += rest;
  return out;
}

function heroParts() {
  const down = downList(), dg = diagnosis();
  const tn = src("truenas").data;
  const bak = ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
  const bakKo = bak.filter(a => a.stato === "FAILED" || a.stato === "ABORTED");
  const adg = blockers().filter(i => !i.ok);
  let msg, cta = "", tail = ""; // tail: cosa fa Hommet per il servizio giù / what Hommet does about the service that is down
  const b = x => `<b>${esc(x)}</b>`;
  if (kumaBlind()) {
    msg = T("Uptime Kuma non risponde: non so come stanno i servizi.", "Uptime Kuma is not responding: I can't tell how the services are.");
  } else if (dg) {
    msg = dg.msg;
  } else if (down.length === 1) {
    const d0 = down[0], rv = D.riavvio || {}, last = (D.riavvii || {})[d0.truenas] || 0;
    msg = T(`La casa sta bene. Solo ${b(d0.nome)} non risponde${d0.giu_da ? ` da ${since(d0.giu_da)}` : ""}.`,
      `All good at home. Only ${b(d0.nome)} is not responding${d0.giu_da ? ` for ${since(d0.giu_da)}` : ""}.`);
    if (d0.truenas && d0.giu_da && last >= d0.giu_da) tail = T(` L'ho riavviato alle ${hhmm(new Date(last * 1000))}, ma non risponde ancora.`, ` I restarted it at ${hhmm(new Date(last * 1000))}, but it's still not responding.`);
    else if (d0.truenas && rv.attivo && d0.giu_da) { const at = `<span class="mono">${hhmm(new Date((d0.giu_da + rv.minuti * 60) * 1000))}</span>`; tail = T(` Se non riparte da solo, lo riavvio io alle ${at}.`, ` If it doesn't recover, I'll restart it at ${at}.`); }
    msg += tail;
  } else if (down.length > 1) {
    msg = T(`${and(down.map(d => b(d.nome)))} non rispondono.`, `${and(down.map(d => b(d.nome)))} are not responding.`);
  } else {
    msg = isActive("svc") && !src("kuma").data ? T("In attesa dei dati dei servizi…", "Waiting for service data…") : isActive("svc") ? T("La casa sta bene: tutti i servizi rispondono.", "All good at home: every service is responding.") : T("Benvenuto nella tua casa.", "Welcome home.");
  }
  const extra = [];
  const bn = i => /adguard|pi-?hole/i.test(i.nome) ? i.nome : `${i.tipo || "AdGuard"} ${i.nome}`;
  if (adg.length) extra.push(adg.length > 1 ? T(`${and(adg.map(i => esc(bn(i))))} non rispondono.`, `${and(adg.map(i => esc(bn(i))))} are not responding.`)
    : T(`${esc(bn(adg[0]))} non risponde.`, `${esc(bn(adg[0]))} is not responding.`));
  if (bakKo.length) extra.push(T(`Un backup non è riuscito: ${b(bakKo[0].nome)}.`, `A backup failed: ${b(bakKo[0].nome)}.`));
  const lc = x => x.charAt(0).toLowerCase() + x.slice(1);
  const gravi = tn ? tn.allarmi.filter(a => !a.lieve) : [];
  if (gravi.length) extra.push(T(`TrueNAS segnala: ${b(lc(gravi[0].testo))}${gravi.length > 1 ? (gravi.length === 2 ? " e un altro" : ` e altri ${gravi.length - 1}`) : ""}.`, `TrueNAS reports: ${b(lc(gravi[0].testo))}${gravi.length > 1 ? ` and ${gravi.length - 1} more` : ""}.`));
  // avvisi lievi (es. aggiornamento disponibile): solo nel riquadro del NAS, non qui
  // mild notices (e.g. update available): only in the NAS widget, not here
  if (extra.length) msg += " " + extra.join(" ");
  if (dg) {
    const go = dg.d.nas && dg.d.tipo !== "spento" && D.link_truenas ? `<a class="btn light" href="${esc(D.link_truenas)}">${T("Apri TrueNAS", "Open TrueNAS")}</a>` : "";
    cta = `<div class="cta">${go}${D.link_uptime ? `<a class="btn ghost" href="${esc(D.link_uptime)}">${T("Vedi Uptime Kuma", "Open Uptime Kuma")}</a>` : ""}</div>`;
  } else if (down.length) {
    const d = down[0];
    const rl = T(`↻ Riavvia ${esc(d.nome)}`, `↻ Restart ${esc(d.nome)}`);
    cta = d.truenas
      ? `<div class="cta"><button class="btn light" data-restart="${esc(d.truenas)}" data-label="${rl}">${rl}</button>${d.url ? `<a class="btn ghost" href="${esc(d.url)}">${T("Apri", "Open")} ${esc(d.nome)}</a>` : ""}</div>`
      : `<div class="cta">${d.url ? `<a class="btn light" href="${esc(d.url)}">${T("Apri", "Open")} ${esc(d.nome)}</a>` : ""}${D.link_uptime ? `<a class="btn ghost" href="${esc(D.link_uptime)}">${T("Vedi Uptime Kuma", "Open Uptime Kuma")}</a>` : ""}</div>`;
  } else if (gravi.length && D.link_truenas) {
    cta = `<div class="cta"><a class="btn ghost" href="${esc(D.link_truenas)}">${T("Apri TrueNAS", "Open TrueNAS")}</a></div>`;
  }
  return { msg, cta, down, bakKo, gravi, dg, tail };
}

// ------------------------------------------------------------ tema Giornale / Journal theme
// la prima pagina di un quotidiano: un titolo che riassume la casa, poi le "colonne"
// a newspaper front page: one headline that sums up the home, then the "columns"
const THEMES = ["classic", "journal", "breath", "control"];
const theme = () => (D && THEMES.includes(D.tema) && !(D.tema === "control" && salaFailed) ? D.tema : "classic");
function applyTheme(t) {
  THEMES.forEach(x => document.documentElement.classList.toggle("t-" + x, x === t));
  try { localStorage.setItem("hommet_tema", t); } catch (e) {}
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = t === "journal" ? "#F4EFE6" : t === "breath" ? "#0B1412" : t === "control" ? "#050807" : "#11100E";
  if (t !== "control" && window.Sala) window.Sala.stop();
}
// ------------------------------------------------------------ tema Sala di controllo / Control room theme
// scritto in React (sorgente in sala/): si scarica solo quando è scelto, gli altri temi restano leggeri
// written in React (source in sala/): downloaded only when selected, the other themes stay light
let salaLoading = false, salaFailed = false;
function renderSala() {
  if (window.Sala) { window.Sala.render(); return; }
  if (salaLoading) return;
  salaLoading = true;
  const css = document.createElement("link"), js = document.createElement("script");
  css.rel = "stylesheet"; css.href = "/sala.css"; js.src = "/sala.js";
  const ready = [css, js].map(el => new Promise((ok, ko) => { el.onload = ok; el.onerror = ko; }));
  document.head.append(css, js);
  Promise.all(ready).then(() => { salaLoading = false; render(); })
    .catch(() => { salaLoading = false; salaFailed = true; render(); }); // non arriva: si resta sul Classico / not loading: fall back to Classic
}
function journalHeadline(p) {
  const h = new Date().getHours();
  const i = x => `<i>${x}</i>`;
  if (p.dg) return p.dg.title;
  if (p.down.length === 1) return T(`${esc(p.down[0].nome)} ${i("non risponde.")}`, `${esc(p.down[0].nome)} ${i("is down.")}`);
  if (p.down.length > 1) return T(`${p.down.length} servizi ${i("non rispondono.")}`, `${p.down.length} services ${i("are down.")}`);
  if (kumaBlind()) return T(`Uptime Kuma ${i("non risponde.")}`, `Uptime Kuma ${i("is down.")}`);
  if (p.bakKo.length) return T(`Un backup ${i("non è riuscito.")}`, `A backup ${i("failed.")}`);
  if (p.gravi.length) return T(`TrueNAS ${i("chiede attenzione.")}`, `TrueNAS ${i("needs attention.")}`);
  if (blockers().some(x => !x.ok)) return T(`Il blocco pubblicità ${i("zoppica.")}`, `Ad blocking ${i("is limping.")}`);
  if (h >= 5 && h < 12) return T(`Una notte ${i("tranquilla.")}`, `A quiet ${i("night.")}`);
  if (h >= 12 && h < 18) return T(`Una giornata ${i("tranquilla.")}`, `A quiet ${i("day.")}`);
  return T(`Una serata ${i("tranquilla.")}`, `A quiet ${i("evening.")}`);
}
// striscia "Ultim'ora" con le ultime attività / "Latest" ticker with the latest activity
function journalTicker() {
  const ev = (D.eventi || []).slice(0, 8);
  if (!ev.length) return "";
  const items = ev.map(e => `<span class="ji ${e.tipo === "errore" ? "ko" : ""}"><i>${when(e.t)}</i>${esc(eventText(e))}</span>`).join("");
  const len = ev.reduce((a, e) => a + eventText(e).length + 8, 0);
  return `<div class="jticker"><b>${T("Ultim'ora", "Latest")}</b><div class="jwin"><div class="jtrack" style="--dur:${Math.max(20, Math.round(len / 6))}s">${items}${items.replace(/class="ji/g, 'aria-hidden="true" class="ji')}</div></div></div>`;
}
function renderJournalHead() {
  const now = new Date(), p = heroParts(), who = D.persona || "";
  const t = src("truenas"), nasState = isActive("nas") && t.data && !t.err ? `${esc(t.data.nome)} · ${T("acceso da", "up for")} ${since(Date.now() / 1000 - t.data.acceso_da)}`
    : isActive("nas") && t.err ? `<span class="hk">${T("NAS non raggiungibile", "NAS unreachable")}</span>` : "";
  return `<header class="jmast" id="top"><div class="jbar"><span class="jname">${esc(D.nome || "Hommet")}<i> · ${T("il giornale della casa", "the home gazette")}</i>${verTag()}</span>
      <span class="jdate" id="clock">${longDate(now)}</span>
      <form class="search" id="cerca" autocomplete="off">${SEARCH}<input id="q" placeholder="${T("Cerca su Google o tra le app", "Search Google or your apps")}" enterkeyhint="search"><kbd>/</kbd></form>
      <button class="edbtn" data-edit title="${T("Modifica la disposizione", "Edit layout")}">${EDIT_ICON}</button><button class="edbtn" data-theme-next title="${T("Cambia tema", "Switch theme")}">${THEME_ICON}</button><button class="edbtn" data-settings title="${T("Impostazioni", "Settings")}">${GEAR_ICON}</button></div></header>
    ${journalTicker()}
    <div class="jfront"><div class="jmain"><div class="jkick">${greeting(now.getHours())}${who ? `, ${esc(who)}` : ""}.${nasState ? ` <span>${nasState}</span>` : ""}</div>
      <h1 class="jh">${journalHeadline(p)}</h1><p class="lede">${p.msg}</p>${p.cta}</div>${renderRings()}</div>`;
}

// ------------------------------------------------------------ tema Respiro / Breath theme
// un cerchio al centro che "respira" piano quando va tutto bene e accelera se qualcosa non va
// a ring in the middle that "breathes" slowly when all is well and speeds up when something is wrong
function breathChips() {
  const out = [], chip = (go, cls, html) => out.push(`<a class="rchip ${cls}" data-goto="${go}" style="--i:${out.length}"><i></i>${html}</a>`);
  const all = blockers().filter(x => x.ok);
  if (isActive("adg") && all.length) chip("w-adg", "", `<b>${num(all.reduce((a, x) => a + (x.bloccate || 0), 0))}</b> ${T("pubblicità fermate", "ads blocked")}`);
  const t = src("truenas").data, sc = src("scrutiny").data;
  if (isActive("nas") && t) chip("w-nas", t.allarmi.some(a => !a.lieve) ? "warn" : "", `NAS <b>${dec(tib(t.usato), 1)}</b> / ${dec(tib(t.totale), 1)} TiB`);
  if (sc && sc.temp_max) chip("w-nas", sc.guasti ? "ko" : sc.temp_max >= 50 ? "warn" : "", `${T("dischi", "disks")} <b>${sc.temp_max}°</b>`);
  const bak = ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
  if (isActive("bak") && bak.length) { const ko = bak.some(a => a.stato === "FAILED" || a.stato === "ABORTED"); chip("w-bak", ko ? "ko" : "", ko ? T("backup <b>non riuscito</b>", "backup <b>failed</b>") : T("backup <b>ok</b>", "backup <b>ok</b>")); }
  const dv = (src("dispositivi").data || {}).lista || [];
  if (dv.length) chip("w-dev", "", `<b>${dv.filter(x => x.online).length}</b> ${T("dispositivi accesi", "devices on")}`);
  const ev = ((src("calendario").data || {}).eventi || [])[0];
  if (ev) { const d = new Date(ev.inizio), today = new Date().toDateString() === d.toDateString(); chip("w-cal", "", `${today ? T("oggi", "today") : `${d.getDate()} ${MONTHS()[d.getMonth()]}`} <b>${ev.tutto_il_giorno ? "" : hhmm(d)}</b> ${esc(ev.titolo)}`); }
  const doc = ((src("paperless").data || {}).documenti || [])[0];
  if (doc) chip("w-doc", "", `${T("nuovo", "new")}: <b>${esc(doc.titolo.length > 28 ? doc.titolo.slice(0, 27) + "…" : doc.titolo)}</b>`);
  return out.join("");
}
// la pagina si ridisegna (es. ogni minuto per l'ora): il respiro riprende dallo stesso punto, senza scatti
// the page is rebuilt (e.g. every minute for the clock): the breathing resumes at the same point, no jump
function syncPhase() {
  const now = performance.now();
  document.querySelectorAll(".rr, .rchip, .jtrack, .dot, .star").forEach(el => {
    const cs = getComputedStyle(el), durs = cs.animationDuration.split(","), base = (el.dataset.d ??= cs.animationDelay);
    const bases = base.split(",");
    el.style.animationDelay = durs.map((d, i) => { const ms = parseFloat(d) * 1000, b = parseFloat(bases[i] || bases[0]) * 1000; return ms ? `${-((now - b) % ms)}ms` : bases[i] || "0s"; }).join(",");
  });
}
function renderBreathHead() {
  const now = new Date(), p = heroParts(), who = D.persona || "";
  const mons = monitors(), on = mons.filter(m => m.stato === 1 || m.stato === 3).length;
  const state = p.down.length || p.bakKo.length ? "ko" : p.gravi.length || kumaBlind() || blockers().some(x => !x.ok) ? "warn" : "ok";
  const word = state === "ok" ? T("La casa<br>respira.", "Home is<br>breathing.")
    : p.dg ? p.dg.word
    : p.down.length === 1 ? T(`${esc(p.down[0].nome)}<br>non risponde.`, `${esc(p.down[0].nome)}<br>is down.`)
    : state === "ko" ? T("Qualcosa<br>non va.", "Something's<br>wrong.") : T("Quasi tutto<br>bene.", "Almost<br>all good.");
  const sub = [mons.length && !kumaBlind() ? T(`${on} servizi su ${mons.length}`, `${on} of ${mons.length} services`) : "", p.bakKo.length ? T("backup non riuscito", "backup failed") : ""].filter(Boolean).join(" · ");
  return `<div class="rtop" id="top"><span class="rbrand">${esc(D.nome || "Hommet")}${verTag()}</span><span class="rclock mono" id="clock">${longDate(now)}</span>
      <form class="search" id="cerca" autocomplete="off">${SEARCH}<input id="q" placeholder="${T("Cerca su Google o tra le app", "Search Google or your apps")}" enterkeyhint="search"><kbd>/</kbd></form>
      <button class="edbtn" data-edit title="${T("Modifica la disposizione", "Edit layout")}">${EDIT_ICON}</button><button class="edbtn" data-theme-next title="${T("Cambia tema", "Switch theme")}">${THEME_ICON}</button><button class="edbtn" data-settings title="${T("Impostazioni", "Settings")}">${GEAR_ICON}</button></div>
    <section class="rhero s-${state}"><div class="rorb"><i class="rr r3"></i><i class="rr r2"></i><i class="rr r1"></i>
      <div class="rcore"><div class="rgreet">${T("Ciao", "Hi")}${who ? ` ${esc(who)}` : ""}</div><div class="rword">${word}</div>${sub ? `<div class="rsub">${sub}</div>` : ""}</div></div>
      ${state === "ok" ? "" : `<p class="lede">${p.msg}</p>${p.cta}`}
      <div class="rchips">${breathChips()}</div><div class="rhint">${T("tocca un bollino per i dettagli", "tap a chip for details")}</div></section>`;
}

function renderRings() {
  // riepilogo in parole / plain-words summary
  const mons = monitors(), down = downList(), dg = diagnosis();
  const on = mons.filter(m => m.stato === 1 || m.stato === 3).length;
  const bak = ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
  const adg = blockers();
  const adgOk = adg.filter(i => i.ok).length;
  const rows = [], NA = T("dati non disponibili", "no data yet");
  const S = T("Servizi", "Services"), B = "Backup", A = T("Blocco pubblicità", "Ad blocking");
  if (isActive("svc")) {
    if (kumaBlind()) rows.push(["warn", S, T("Uptime Kuma non risponde", "Uptime Kuma is not responding"), ""]);
    else if (!mons.length) rows.push(["?", S, NA, ""]);
    else if (!down.length) rows.push(["ok", S, T(`${on} su ${mons.length} rispondono`, `${on} of ${mons.length} responding`), ""]);
    else if (dg) rows.push(["ko", S, `${T(`${down.length} giù`, `${down.length} down`)} · ${dg.row}`, ""]);
    else if (down.length === 1) rows.push(["ko", S, T(`${esc(down[0].nome)} non risponde${down[0].giu_da ? " da " + since(down[0].giu_da) : ""}`, `${esc(down[0].nome)} down${down[0].giu_da ? " for " + since(down[0].giu_da) : ""}`), ""]);
    else rows.push(["ko", S, T(`${and(down.slice(0, 2).map(d => esc(d.nome)))}${down.length > 2 ? ` e altri ${down.length - 2}` : ""} non rispondono`, `${and(down.slice(0, 2).map(d => esc(d.nome)))}${down.length > 2 ? ` and ${down.length - 2} more` : ""} down`), ""]);
  }
  const ko = bak.filter(a => a.stato === "FAILED" || a.stato === "ABORTED");
  const run = bak.filter(a => a.stato === "RUNNING");
  const recent = bak.length && bak.every(a => a.fine && Date.now() / 1000 - a.fine < 36 * 3600);
  const orari = bak.filter(a => a.orario != null).map(a => `${pad(a.orario)}:${pad(a.minuto || 0)}`).join(" · ");
  if (isActive("bak")) {
    if (!bak.length) rows.push(["?", B, T("nessuna attività di backup in cloud", "no cloud backup tasks"), ""]);
    else if (ko.length) rows.push(["ko", B, T(`${esc(and(ko.map(a => a.nome)))} non ${ko.length > 1 ? "riusciti" : "riuscito"}`, `${esc(and(ko.map(a => a.nome)))} failed`), orari]);
    else if (run.length) rows.push(["wait", B, T("in corso adesso…", "running now…"), orari]);
    else if (recent) rows.push(["ok", B, T(`riusciti stanotte, ${bak.length} su ${bak.length}`, `all ${bak.length} succeeded last night`), orari]);
    else rows.push(["warn", B, T("nessun backup nelle ultime 36 ore", "no backup in the last 36 hours"), orari]);
  }
  if (isActive("adg")) {
    if (!adg.length) rows.push(["?", A, NA, ""]);
    else if (adgOk === adg.length) rows.push(["ok", A, T(`attivo su ${plural(adg.length, "1 server", "# server")}`, `active on ${plural(adg.length, "1 server", "# servers")}`), ""]);
    else if (adgOk) rows.push(["warn", A, T(`attivo su ${adgOk} di ${adg.length}: ${esc(adg.filter(i => !i.ok).map(i => i.nome).join(", "))} spento`, `active on ${adgOk} of ${adg.length}: ${esc(adg.filter(i => !i.ok).map(i => i.nome).join(", "))} down`), ""]);
    else rows.push(["ko", A, T("spento ovunque", "down everywhere"), ""]);
  }
  if (!rows.length) return `<section class="card ringcard stato"><div class="sv-v wait"><i>…</i>${T("Nessun servizio collegato", "No services connected")}</div><button class="btn ghost" data-settings style="margin-top:8px">${T("Collega i tuoi servizi", "Connect your services")}</button></section>`;
  const bad = rows.filter(r => r[0] === "ko" || r[0] === "warn").length;
  const unknown = rows.every(r => r[0] === "?");
  const verdict = unknown ? `<div class="sv-v wait"><i>…</i>${T("In attesa dei dati", "Waiting for data")}</div>`
    : bad ? `<div class="sv-v ko"><i>!</i>${plural(bad, T("1 cosa da controllare", "1 thing to check"), T("# cose da controllare", "# things to check"))}</div>`
    : `<div class="sv-v"><i>✓</i>${T("Tutto funziona", "Everything works")}</div>`;
  const ic = { ok: "✓", ko: "✕", warn: "!", wait: "…", "?": "?" };
  return `<section class="card ringcard stato">${verdict}` + rows.map(([k, n, d, t]) =>
    `<div class="sv-r ${k}"><span class="sv-i">${ic[k]}</span><span class="sv-t"><span class="sv-n">${n}</span><span class="sv-d">${d}</span></span>${t ? `<span class="sv-o">${t}</span>` : ""}</div>`).join("") + `</section>`;
}

// icona non trovata: le prime due lettere del nome / icon not found: the first two letters of the name
function iconFallback(img) { const s = document.createElement("span"); s.className = "ini"; s.textContent = img.dataset.ini; img.replaceWith(s); }
function renderApps() {
  if (!(D.app || []).length) return `<section class="card appbar" id="appbar"><div class="grp"><div class="eyebrow">App</div><button class="btn ghost" data-settings>${T("+ Aggiungi le tue app", "+ Add your apps")}</button></div></section>`;
  return `<section class="card appbar" id="appbar">` + (D.app || []).map(g =>
    `<div class="grp" style="--n:${g.app.length}"><div class="eyebrow">${esc(g.gruppo)}</div><div class="gi">` +
    g.app.map(a => {
      const m = findMonitor(a.monitor);
      const st = a.truenas && ((src("truenas").data || {}).app || {})[a.truenas];
      const down = (m && m.stato === 0) || st === "CRASHED";
      const ic = a.icona === "router" ? ROUTER
        : a.icona ? `<img src="${a.icona.startsWith("http") ? esc(a.icona) : ICON_CDN + esc(a.icona) + ".png"}" alt="" decoding="async" data-ini="${esc(a.nome.slice(0, 2))}" onerror="iconFallback(this)">`
          : `<span class="ini">${esc(a.nome.slice(0, 2))}</span>`;
      return `<a class="app${down ? " down" : ""}" href="${esc(a.url)}" title="${esc(a.nome)}${down ? " · " + T("non risponde", "not responding") : ""}"><span class="tile">${ic}${down ? (a.truenas ? `<button class="badge" data-restart="${esc(a.truenas)}" title="${T("Riavvia", "Restart")} ${esc(a.nome)}">↻</button>` : '<b class="badge">!</b>') : ""}</span><span class="al">${esc(a.nome)}</span></a>`;
    }).join("") + `</div></div>`).join("") + `</section>`;
}

function renderAdguard() {
  const sa = src("adguard"), sp = src("pihole"), title = T("Pubblicità bloccate · 24 ore", "Ads blocked · 24 hours");
  const all = blockers();
  const kinds = [...new Set([...(sa.err || all.some(i => !i.tipo) ? ["AdGuard"] : []), ...(sp.err || all.some(i => i.tipo === "Pi-hole") ? ["Pi-hole"] : [])])].join(" · ") || "AdGuard";
  const s = sa.data ? sa : sp.data ? sp : (sa.err ? sa : sp);
  if (!all.length) return card("w-adg", title, `<span class="t2">${kinds}</span>`, errBox(s, kinds), "adg");
  const d = { istanze: all };
  const ok = d.istanze.filter(i => i.ok), ko = d.istanze.filter(i => !i.ok);
  const sum = k => ok.reduce((a, i) => a + (i[k] || 0), 0);
  const req = sum("richieste"), blk = sum("bloccate");
  const L = 24, q = Array(L).fill(0), b = Array(L).fill(0);
  ok.forEach(i => {
    const rq = i.ore_richieste || [], rb = i.ore_bloccate || [];
    rq.forEach((v, j) => { q[L - rq.length + j] += v; });
    rb.forEach((v, j) => { b[L - rb.length + j] += v; });
  });
  const max = Math.max(1, ...q);
  const bars = q.map((v, j) => `<div class="bc" title="${num(v)} ${T("richieste", "queries")}, ${num(b[j])} ${T("bloccate", "blocked")}"><i style="height:${Math.max(2, v / max * 100).toFixed(1)}%"><u style="height:${v ? (b[j] / v * 100).toFixed(1) : 0}%"></u></i></div>`).join("");
  const now = new Date(), labels = [];
  for (let k = 0; k < 7; k++) {
    const back = 23 - k * 4;
    labels.push(back <= 0 ? T("ora", "now") : pad(new Date(now - back * 3600e3).getHours()));
  }
  labels[6] = T("ora", "now");
  const right = ko.length ? `<span class="chip coral">${ko.map(i => esc(i.nome)).join(", ")} ${T("giù", "down")}</span>` : `<span class="t2">${kinds}</span>`;
  const pct = req ? dec(blk / req * 100, 0) : "0";
  const tops = {};
  ok.forEach(i => (i.top_bloccati || []).forEach(([k, v]) => { tops[k] = (tops[k] || 0) + v; }));
  const top = Object.entries(tops).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const topHtml = top.length ? `<div class="adtopl"><div class="t2">${T("Più bloccati", "Top blocked")}</div>${top.map(([k, v]) => `<div><span title="${esc(k)}"><bdi>${esc(k.replace(/^www\./, ""))}</bdi></span><b>${num(v)}</b></div>`).join("")}</div>` : "";
  return card("w-adg", title, right,
    `<div class="adtop"><div class="huge serif">${num(blk)}</div>${topHtml}<div class="t2">${T(`su ${num(req)} richieste <br>della casa`, `of ${num(req)} queries <br>at home`)} · <b>${pct}%</b></div></div>
     <div class="bars">${bars}</div><div class="axis mono">${labels.map(l => `<span>${l}</span>`).join("")}</div>${sa.data && sa.err ? errBox(sa, "AdGuard") : ""}${sp.data && sp.err ? errBox(sp, "Pi-hole") : ""}`, "adg");
}

function renderServices() {
  const s = src("kuma"), mons = monitors(), title = T("Servizi · ultime 24 ore", "Services · last 24 hours");
  if (!mons.length) return card("w-svc", title, "", errBox(s, "Uptime Kuma"), "svc");
  const small = matchMedia("(max-width:899px)").matches;
  const nDown = mons.filter(m => m.stato === 0).length;
  const right = kumaBlind() ? `<span class="chip amber">${T("dati vecchi", "old data")}</span>` : nDown ? `<span class="chip coral">${plural(nDown, T("1 non risponde", "1 down"), T("# non rispondono", "# down"))}</span>` : `<span class="chip sage">${T("tutti online", "all online")}</span>`;
  const rows = mons.map(m => {
    let h = m.storia || [];
    if (small) h = h.slice(-16);
    const cells = h.map(v => `<i class="${v == null ? "n" : v === 0 ? "bad" : v === 2 ? "warn" : v === 3 ? "mnt" : ""}"></i>`).join("");
    const up = m.uptime24 == null ? "–" : m.uptime24 >= 0.9995 ? "100%" : dec(m.uptime24 * 100, 1) + "%";
    return `<div class="sr${m.stato === 0 ? " alert" : ""}" title="${esc(m.ultimo_msg || "")}"><span class="sn">${esc(cleanMon(m.nome))}</span><span class="st">${cells}</span><span class="sp">${up}</span></div>`;
  }).join("");
  return card("w-svc", title, right, rows + (s.err ? errBox(s, "Uptime Kuma") : ""), "svc");
}

// previsione sullo spazio, calcolata dal server / space forecast, computed by the server
function forecast(f) {
  if (!f) return "";
  if (f.stato === "misuro") return `<div class="fc">${T(`Previsione tra ${plural(f.mancano, "1 giorno", "# giorni")}: sto misurando lo spazio`, `Forecast in ${plural(f.mancano, "1 day", "# days")}: measuring the space`)}</div>`;
  if (f.stato !== "cresce") return `<div class="fc">${T("Al ritmo attuale non si riempie", "Not filling up at the current pace")}</div>`;
  const g = f.giorni, m = Math.round(g / 30.4), y = Math.round(g / 365);
  const t = g < 1 ? T("meno di un giorno", "less than a day") : g < 21 ? plural(g, T("1 giorno", "1 day"), T("# giorni", "# days")) : g < 60 ? T(`${Math.round(g / 7)} settimane`, `${Math.round(g / 7)} weeks`)
    : m < 24 ? T(`${m} mesi`, `${m} months`) : T(`${y} anni`, `${y} years`);
  const c = f.prima_stima ? "" : g < 30 ? "hk" : g < 90 ? "hw" : "";
  return `<div class="fc" title="${T(`Cresce di circa ${gbs(f.al_giorno * 30)} al mese`, `Growing by about ${gbs(f.al_giorno * 30)} a month`)}">${T("Al ritmo attuale si riempie tra", "At the current pace it fills up in")} <b class="${c}">${t}</b>${f.prima_stima ? ` <span>(${T("prima stima", "early estimate")})</span>` : ""}</div>`;
}

function renderNas() {
  const s = src("truenas"), t = s.data, sc = src("scrutiny").data;
  if (!t) return card("w-nas", "NAS", "", errBox(s, "TrueNAS"), "nas");
  const nA = t.allarmi.length, lievi = nA && t.allarmi.every(a => a.lieve);
  const tip = esc(t.allarmi.map(a => a.testo + (a.originale && a.originale !== a.testo ? " — " + a.originale : "")).join("\n"));
  const right = lievi ? `<span class="chip info" title="${tip}">${plural(nA, T("1 avviso", "1 notice"), T("# avvisi", "# notices"))}</span>`
    : nA ? `<span class="chip amber" title="${tip}">${plural(nA, T("1 allarme", "1 alert"), T("# allarmi", "# alerts"))}</span>`
    : t.sano === false ? `<span class="chip coral">${T("pool non sano", "pool unhealthy")}</span>` : `<span class="chip sage">${T("sano", "healthy")}</span>`;
  const used = tib(t.usato), tot = tib(t.totale);
  const p = used && tot ? used / tot * 100 : 0;
  const nd = n => plural(n, T("1 disco", "1 disk"), T("# dischi", "# disks"));
  const disks = sc ? (sc.guasti ? `<span style="color:var(--coral-ink)">Scrutiny · ${nd(sc.guasti)} ${T("con problemi", "with problems")}</span>` : `Scrutiny · ${nd(sc.sani)} ${T("sani", "healthy")}`) : (isActive("scr") ? "Scrutiny · –" : "");
  const chips = sc && sc.dischi && sc.dischi.length ? `<div class="disks">${sc.dischi.map(x => `<span class="dk${x.stato ? " bad" : ""}" title="${esc(x.modello)}"><b>${esc(x.nome)}</b>${x.temp ? x.temp + "°" : "–"}</span>`).join("")}</div>` : "";
  const first = t.allarmi.find(a => !a.lieve) || t.allarmi[0];
  const alarm = nA ? `<div class="alm${lievi ? " lieve" : ""}" title="${tip}">${lievi ? (first.aggiornamento ? "↑" : "ℹ") : "⚠"} ${esc(first.testo)}${nA > 1 ? ` <span>${nA === 2 ? T("e un altro", "and 1 more") : T(`e altri ${nA - 1}`, `and ${nA - 1} more`)}</span>` : ""}</div>` : "";
  return card("w-nas", esc(t.nome), right,
    `<div class="big serif">${used != null ? dec(used, 1) : "–"} <small>${T("TiB usati", "TiB used")}</small></div>
     <div class="t2">${T("su", "of")} ${tot != null ? dec(tot, 1) : "–"} TiB${t.stato_pool ? " · " + esc(t.stato_pool) : ""}</div>
     <div class="cap"><i style="width:${p.toFixed(1)}%"></i></div>${forecast(t.previsione)}${chips}${alarm}
     <div class="kv"><div><span>${T("Carico", "Load")}</span><b>${t.carico != null ? dec(t.carico, 2) : "–"}</b></div>
     <div><span>${T("Dischi", "Disks")}</span><b>${sc && sc.temp_max ? sc.temp_max + "°" : "–"}</b></div>
     <div><span>${T("Acceso da", "Uptime")}</span><b>${uptime(t.acceso_da)}</b></div></div>
     ${disks ? `<div class="t2" style="margin-top:12px">${disks}</div>` : ""}${s.err ? errBox(s, "TrueNAS") : ""}`, "nas");
}

function health(x) {
  // salute dei dispositivi / device health: yellow/red when worrying
  const parts = [], warn = [];
  const lvl = (v, a, b) => v >= b ? "hk" : v >= a ? "hw" : "";
  if (x.temp != null) { const c = lvl(x.temp, 70, 80); parts.push(`<b class="${c}">${x.temp}°</b>`); if (c) warn.push(T("caldo", "hot")); }
  if (x.ram_tot_mb) { const u = Math.round(100 - 100 * x.ram_libera_mb / x.ram_tot_mb), c = lvl(u, 85, 95); parts.push(`RAM <b class="${c}">${u}%</b>`); if (c) warn.push(T("RAM piena", "RAM full")); }
  if (x.sd_tot_gb) { const u = Math.round(100 - 100 * x.sd_libera_gb / x.sd_tot_gb), c = lvl(u, 80, 90); parts.push(`${T("SD", "Disk")} <b class="${c}">${u}%</b>`); if (c) warn.push(T("disco pieno", "disk full")); }
  if (x.corrente_bassa || x.rallentato) { parts.push(`<b class="hk">⚡ ${T("alimentazione", "power")}</b>`); warn.push(T("alimentazione debole", "low voltage")); }
  else if (x.corrente_bassa_prima) parts.push(`<b class="hw" title="${T("Tensione bassa da quando è acceso: controlla alimentatore e cavo", "Low voltage since boot: check the power supply and cable")}">⚡</b>`);
  return { html: parts.join(" · "), warn };
}

function renderDevices() {
  const s = src("dispositivi"), d = s.data, title = T("Dispositivi", "Devices");
  if (!d) return card("w-dev", title, "", errBox(s, title), "devc");
  const warns = [];
  const rows = d.lista.map(x => {
    const h = health(x);
    if (x.online && h.warn.length) warns.push(`${x.nome}: ${h.warn.join(", ")}`);
    const sub = h.html && x.online ? h.html : esc(x.descr);
    if (x.wol && !x.online) {
      return `<button class="power" data-wake="${esc(x.id)}"><span class="pb">${POWER}</span><span><span class="t1">${esc(x.nome)}</span><br><span class="t2" data-wl>${T("Spento · tocca per accendere", "Off · tap to power on")}</span></span></button>`;
    }
    const st = x.online ? '<span class="on">online</span>' : x.online === false ? `<span class="off">${T("spento", "off")}</span>` : '<span class="off">?</span>';
    const off = x.online && x.spegni ? `<button class="offbtn" data-shutdown="${esc(x.id)}" data-label="${T("Spegni", "Shut down")}" title="${T("Spegni", "Shut down")} ${esc(x.nome)}">${T("Spegni", "Shut down")}</button>` : "";
    return `<div class="dv" title="${esc(x.descr)}"><div><div class="t1">${esc(x.nome)}</div><div class="t2 hl">${sub}</div></div><div class="dvr">${off}${st}</div></div>`;
  }).join("");
  const chip = warns.length ? `<span class="chip amber" title="${esc(warns.join(" · "))}">${T("attenzione", "warning")}</span>` : "";
  return card("w-dev", title, chip, rows, "devc");
}

function gbs(b, whole) {
  if (b == null) return "–";
  if (whole && b >= 1e12) return `${Math.round(b / 1.0995e12)} TB`; // taglia del pacchetto / plan size
  const g = b / 1e9;
  return g >= 1000 ? `${(g / 1000).toLocaleString(T("it-IT", "en-GB"), { maximumFractionDigits: 2 })} TB` : `${Math.round(g)} GB`;
}

function renderBackup() {
  const s = src("backup"), d = s.data;
  if (!d) return card("w-bak", "Backup", "", errBox(s, "Backup"), "bak");
  const list = d.attivita.filter(a => a.attiva);
  if (!list.length) return card("w-bak", "Backup", "", `<div class="empty">${T("Nessuna attività di backup in cloud.", "No cloud backup tasks.")}</div>${errBox(s, "Backup")}`, "bak");
  const ko = list.filter(a => a.stato === "FAILED" || a.stato === "ABORTED");
  const run = list.filter(a => a.stato === "RUNNING");
  const recent = list.every(a => a.fine && Date.now() / 1000 - a.fine < 36 * 3600);
  let head, chip;
  if (ko.length) { head = `<div class="serif mid bad">${T("Un backup<br><em>non è riuscito.</em>", "A backup<br><em>failed.</em>")}</div>`; chip = `<span class="chip coral">${T("errore", "error")}</span>`; }
  else if (run.length) { head = `<div class="serif mid">${T("Backup<br><em>in corso…</em>", "Backup<br><em>running…</em>")}</div>`; chip = `<span class="chip amber">${T("in corso", "running")}</span>`; }
  else if (recent) { head = `<div class="serif mid">${T("Stanotte è stato<br><em>salvato tutto.</em>", "Everything was<br><em>saved last night.</em>")}</div>`; chip = '<span class="chip sage">✓ ok</span>'; }
  else { head = `<div class="serif mid bad">${T("Backup<br><em>non recente.</em>", "Backup<br><em>not recent.</em>")}</div>`; chip = `<span class="chip amber">${T("controlla", "check")}</span>`; }
  const rows = list.map(a => {
    const t = a.inizio ? hhmm(new Date(a.inizio * 1000)) : a.fine ? hhmm(new Date(a.fine * 1000)) : "–";
    const res = a.stato === "SUCCESS" ? (a.durata_s ? `${Math.max(1, Math.round(a.durata_s / 60))} min` : "ok")
      : a.stato === "RUNNING" ? T("in corso", "running") : a.stato ? `<span class="ko">${a.stato === "FAILED" ? T("errore", "error") : esc(a.stato.toLowerCase())}</span>` : T("mai eseguito", "never run");
    return `<div><span class="mono">${t}</span>${esc(a.nome)}<b${a.stato === "FAILED" ? ' class="ko"' : ""}>${res}</b></div>`;
  }).join("");
  const hist = list.filter(a => (a.storia || []).length).map(a => `<div class="bh"><span>${esc(a.nome)}</span><span class="bd">${Array.from({ length: 14 }, (_, i) => { const h = a.storia[a.storia.length - 14 + i]; return `<i class="${h ? (h.ok ? "ok" : "ko") : ""}" title="${h ? when(h.t) : ""}"></i>`; }).join("")}</span></div>`).join("");
  const next = list.filter(a => a.orario != null).map(a => `${pad(a.orario)}:${pad(a.minuto || 0)}`).join(T(" e ", " and "));
  const hz = src("hetzner").data;
  let space = "";
  if (hz && hz.configurato && hz.usato != null && hz.totale) {
    const pc = Math.min(100, Math.round(100 * hz.usato / hz.totale)), c = pc >= 90 ? "hk" : pc >= 75 ? "hw" : "";
    space = `<div class="hz" title="${T("Dati", "Data")} ${gbs(hz.dati)} · snapshot ${gbs(hz.snapshot)}"><div class="t2"><span>${T("Spazio Hetzner", "Hetzner space")}</span><b class="${c}">${gbs(hz.usato)} ${T("di", "of")} ${gbs(hz.totale, true)}</b></div><div class="hzb"><i class="${c}" style="width:${Math.max(pc, 1)}%"></i></div>${forecast(hz.previsione)}</div>`;
  }
  return card("w-bak", "Backup", chip, `${head}${space}<div class="bl">${rows}</div>${hist ? `<div class="bhs"><div class="t2">${T("Ultime 14 esecuzioni", "Last 14 runs")}</div>${hist}</div>` : ""}${next ? `<div class="t2" style="margin-top:16px">${T("Prossimi", "Next")}: ${next}</div>` : ""}${s.err ? errBox(s, "Backup") : ""}`, "bak");
}

const EVENTS = {
  down: n => T(`${n} non risponde`, `${n} is not responding`),
  up: n => T(`${n} di nuovo online`, `${n} is back online`),
  bak_ok: n => T(`${/^backup/i.test(n) ? n : "Backup " + n} completato`, `${/^backup/i.test(n) ? n : "Backup " + n} completed`),
  bak_ko: n => T(`${/^backup/i.test(n) ? n : "Backup " + n} non riuscito`, `${/^backup/i.test(n) ? n : "Backup " + n} failed`),
  wake: n => T(`Accensione ${n} inviata`, `Power-on sent to ${n}`),
  shutdown: n => T(`${n} spento da Hommet`, `${n} shut down from Hommet`),
  restart: n => T(`${n} riavviato`, `${n} restarted`),
  restart_auto: n => T(`${n} riavviato in automatico`, `${n} restarted automatically`),
  restart_fail: n => T(`Riavvio automatico di ${n} non riuscito`, `Automatic restart of ${n} failed`),
};
function eventText(e) { return e.k && EVENTS[e.k] ? EVENTS[e.k](cleanMon(e.n)) : e.testo || ""; }

let FULL = false; // riquadro aperto a tutto schermo: elenchi completi / widget opened full screen: complete lists
const cut = n => (FULL ? 99 : n);
function renderActivity() {
  const ev = (D.eventi || []).slice(0, cut(12));
  const col = { errore: "#F07A62", ok: "#4FB083", info: "#2F4BDB" };
  const body = ev.length ? '<div class="fit">' + ev.map(e => `<div class="ac"><i style="background:${col[e.tipo] || col.info}"></i><div><div class="t1">${esc(eventText(e))}</div><div class="t2">${when(e.t)}</div></div></div>`).join("") + "</div>"
    : `<div class="empty">${T("Ancora niente da segnalare.", "Nothing to report yet.")}</div>`;
  return card("w-act", T("Attività", "Activity"), "", body, "act");
}

function renderCalendar() {
  const s = src("calendario"), d = s.data, title = T("Prossimi appuntamenti", "Upcoming");
  // il riquadro intero apre il calendario / the whole card opens the calendar
  if (!d) return card("w-cal", title, "", errBox(s, T("Calendario", "Calendar")), "cal");
  const small = matchMedia("(max-width:899px)").matches;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const big = matchMedia("(min-width:1280px) and (min-height:760px)").matches;
  const allDay = T("tutto il giorno", "all day");
  const evs = d.eventi.slice(0, cut(small ? 4 : big ? 12 : 3)).map(e => {
    const dt = new Date(e.inizio);
    const day = new Date(dt); day.setHours(0, 0, 0, 0);
    const diff = Math.round((day - today) / 864e5);
    const lab = diff <= 0 ? T("OGGI", "TODAY") : diff === 1 ? T("DOMANI", "TOMORROW") : DAYS()[dt.getDay()].toUpperCase();
    const h = e.tutto_il_giorno ? allDay : hhmm(dt);
    return `<div class="evc"><div class="evbar" style="background:${esc(e.colore)}"></div><div class="evd">${lab}<b>${dt.getDate()}</b></div><div><div class="evt">${esc(e.titolo)}</div><div class="evh">${h}</div></div></div>`;
  }).join("");
  const days = d.giorni || 10;
  let empty = `<div class="empty">${T(`Nessun appuntamento nei prossimi ${days} giorni.`, `Nothing in the next ${days} days.`)}</div>`;
  if (!evs && d.prossimo) {
    const p = d.prossimo, dt = new Date(p.inizio);
    const diff = Math.round((new Date(dt).setHours(0, 0, 0, 0) - today) / 864e5);
    empty = `<div class="empty">${T(`Niente nei prossimi ${days} giorni. Il prossimo è tra ${diff} giorni:`, `Nothing in the next ${days} days. The next one is in ${diff} days:`)}</div>
      <div class="evs"><div class="evc"><div class="evbar" style="background:${esc(p.colore)}"></div><div class="evd">${MONTHS()[dt.getMonth()].toUpperCase()}<b>${dt.getDate()}</b></div><div><div class="evt">${esc(p.titolo)}</div><div class="evh">${DAYS()[dt.getDay()]} · ${p.tutto_il_giorno ? allDay : hhmm(dt)}</div></div></div></div>`;
  }
  return card("w-cal", title, "", evs ? `<div class="evs fit">${evs}</div>` : empty, "cal");
}

function renderDocs() {
  const s = src("paperless"), d = s.data, title = T("Ultimi documenti", "Latest documents");
  // il riquadro intero apre Paperless / the whole card opens Paperless
  if (!d) return card("w-doc", title, "", errBox(s, "Paperless"), "docs");
  const small = matchMedia("(max-width:899px)").matches;
  const icon = ICON_CDN + "paperless-ngx.png";
  const big = matchMedia("(min-width:1280px) and (min-height:760px)").matches;
  const rows = d.documenti.slice(0, cut(small ? 4 : big ? 10 : 3)).map(x => {
    const ts = x.data ? Date.parse(x.data) / 1000 : null;
    const tag = x.tag ? `<span class="tag" style="--c:${esc(x.tag.colore)}">${esc(x.tag.nome)}</span>` : "";
    return `<a class="dr" href="${esc(x.link)}"><span class="dic"><img src="${icon}" alt=""></span><span class="dt"><span class="t1" style="display:block">${esc(x.titolo)}</span><span class="t2">${ts ? ago(ts) : ""}</span></span>${tag}</a>`;
  }).join("");
  return card("w-doc", title, "", rows ? `<div class="fit">${rows}</div>` : `<div class="empty">${T("Nessun documento.", "No documents.")}</div>`, "docs");
}

function renderRss() {
  const s = src("rss"), d = s.data, title = esc(D.titolo_rss || T("Notizie", "News"));
  if (!d) return card("w-rss", title, "", errBox(s, "Feed"), "rss");
  const small = matchMedia("(max-width:899px)").matches;
  const seen = new Set(), first = [], rest = [];
  d.articoli.forEach(a => (seen.has(a.fonte) ? rest : (seen.add(a.fonte), first)).push(a));
  const list = first.concat(rest).slice(0, cut(small ? 5 : 4));
  const items = list.map(a => {
    const isNew = lastSeen && a.data && a.data > lastSeen;
    const img = a.immagine ? `<img src="${esc(a.immagine)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
    return `<a class="art" href="${esc(a.link)}" target="_blank" rel="noopener"><div class="thumb"><span class="ph">${esc((a.fonte || "?")[0])}</span>${img}${isNew ? `<span class="nw">${T("nuovo", "new")}</span>` : ""}</div>
      <div class="src"><b>${esc(a.fonte)}</b> · ${a.data ? ago(a.data) : ""}</div><div class="at">${esc(a.titolo)}</div></a>`;
  }).join("");
  return card("w-rss", title, `<span class="t2">${esc(d.fonti.join(", "))}</span>`, `<div class="arts">${items}</div>`, "rss");
}


const pct = (a, b) => (a != null && b ? Math.round(100 * a / b) : null);
function meter(label, p) {
  if (p == null) return "";
  const c = p >= 90 ? "hk" : p >= 75 ? "hw" : "";
  return `<div class="mt"><span>${label}</span><span class="hzb"><i class="${c}" style="width:${Math.max(p, 1)}%"></i></span><b class="${c}">${p}%</b></div>`;
}

function renderProxmox() {
  const s = src("proxmox"), d = s.data, title = "Proxmox";
  if (!d) return card("w-pve", title, "", errBox(s, "Proxmox"), "pve");
  const on = d.guest.filter(g => g.acceso).length, offN = d.nodi.filter(n => !n.online);
  const right = offN.length ? `<span class="chip coral">${esc(offN.map(n => n.nome).join(", "))} ${T("spento", "offline")}</span>`
    : `<span class="chip sage">${T(`${on} su ${d.guest.length} accese`, `${on} of ${d.guest.length} running`)}</span>`;
  const nodes = d.nodi.map(n => `<div class="pn"><div class="t1">${esc(n.nome)}${n.online ? "" : ` <span class="off">${T("spento", "offline")}</span>`}</div>
    ${n.online ? meter("CPU", n.cpu != null ? Math.round(n.cpu * 100) : null) + meter("RAM", pct(n.ram, n.ram_tot)) + meter(T("Disco", "Disk"), pct(n.disco, n.disco_tot)) : ""}</div>`).join("");
  const guests = d.guest.map(g => `<div class="dv"><div><div class="t1"><span class="gt">${g.tipo}</span>${esc(g.nome)}</div><div class="t2 hl">${g.acceso
    ? `CPU ${g.cpu != null ? Math.round(g.cpu * 100) : "–"}% · RAM ${pct(g.ram, g.ram_tot) ?? "–"}%${g.acceso_da ? " · " + uptime(g.acceso_da) : ""}`
    : `#${g.id}${d.nodi.length > 1 ? " · " + esc(g.nodo) : ""}`}</div></div>${g.acceso ? '<span class="on">on</span>' : `<span class="off">${T("spenta", "off")}</span>`}</div>`).join("");
  return card("w-pve", title, right, `<div class="pns">${nodes}</div><div class="fit">${guests || `<div class="empty">${T("Nessuna VM o container.", "No VMs or containers.")}</div>`}</div>${s.err ? errBox(s, "Proxmox") : ""}`, "pve");
}

function haState(x) {
  if (x.manca) return `<span class="off">${T("non trovata", "not found")}</span>`;
  const v = x.stato;
  const words = { on: T("acceso", "on"), off: T("spento", "off"), home: T("a casa", "home"), not_home: T("fuori", "away"),
    open: T("aperto", "open"), closed: T("chiuso", "closed"), locked: T("chiuso a chiave", "locked"), unlocked: T("aperto", "unlocked"),
    playing: T("in riproduzione", "playing"), paused: T("in pausa", "paused"), idle: T("inattivo", "idle"), unavailable: T("non disponibile", "unavailable") };
  if (v === "on" || v === "home" || v === "open" || v === "playing" || v === "unlocked") return `<span class="on">${esc(words[v])}</span>`;
  if (v in words) return `<span class="off">${esc(words[v])}</span>`;
  const n = Number(v);
  return `<b class="hv">${esc(v !== "" && !isNaN(n) ? dec(n, Number.isInteger(n) ? 0 : 1) : v)}${x.unita ? ` <small>${esc(x.unita)}</small>` : ""}</b>`;
}

function renderHA() {
  const s = src("homeassistant"), d = s.data, title = "Home Assistant";
  if (!d) return card("w-ha", title, "", errBox(s, "Home Assistant"), "ha");
  let body;
  if (d.entita) {
    body = `<div class="fit">${d.entita.map(x => `<div class="dv"><div><div class="t1">${esc(x.nome)}</div></div>${haState(x)}</div>`).join("")}</div>`;
  } else {
    const r = d.riepilogo;
    body = `<div class="big serif">${r.luci.length} <small>${T(r.luci.length === 1 ? "luce accesa" : "luci accese", r.luci.length === 1 ? "light on" : "lights on")}</small></div>
      <div class="t2 hl">${esc(r.luci.slice(0, 4).join(", "))}${r.luci.length > 4 ? "…" : ""}</div>
      <div class="kv"><div><span>${T("In casa", "At home")}</span><b>${r.persone ? `${r.persone_casa.length}/${r.persone}` : "–"}</b></div>
      <div><span>${T("Accesi", "On")}</span><b>${r.accesi}</b></div><div><span>${T("Non disp.", "Unavail.")}</span><b>${r.non_disponibili}</b></div></div>`;
  }
  return card("w-ha", title, "", body + (s.err ? errBox(s, "Home Assistant") : ""), "ha");
}

function customVal(v) {
  if (v == null) return "–";
  if (typeof v === "boolean") return v ? "✓" : "✕";
  if (typeof v === "number") return dec(v, Number.isInteger(v) ? 0 : Math.abs(v) < 10 ? 2 : 1);
  return esc(v);
}
function renderCustom(c) {
  const all = src("custom").data || {}, x = all[c.id];
  const id = "w-" + c.id;
  if (!x) return card(id, esc(c.nome), "", `<div class="empty">${T("In attesa dei dati…", "Waiting for data…")}</div>`, "cust");
  const vals = x.valori || [];
  const errHtml = x.ok ? "" : vals.length ? `<div class="stale">${T("Dati vecchi", "Old data")} · ${esc(x.err)}</div>` : `<div class="err">${esc(x.err)}</div>`;
  const first = vals[0];
  const head = first ? `<div class="big serif">${customVal(first.valore)}${first.unita ? ` <small>${esc(first.unita)}</small>` : ""}</div><div class="t2">${esc(first.etichetta)}</div>` : "";
  const rest = vals.slice(1).map(v => `<div class="dv"><div class="t2">${esc(v.etichetta)}</div><b class="hv">${customVal(v.valore)}${v.unita ? ` <small>${esc(v.unita)}</small>` : ""}</b></div>`).join("");
  return card(id, esc(c.nome), "", `${head}${rest ? `<div class="fit cv">${rest}</div>` : ""}${errHtml}`, "cust");
}

// ------------------------------------------------------------ disposizione / layout
const WIDGETS = {
  adg: [() => "AdGuard", () => renderAdguard()], svc: [() => T("Servizi", "Services"), () => renderServices()], nas: [() => "NAS", () => renderNas()],
  dev: [() => T("Dispositivi", "Devices"), () => renderDevices()], bak: [() => "Backup", () => renderBackup()], act: [() => T("Attività", "Activity"), () => renderActivity()],
  cal: [() => T("Appuntamenti", "Calendar"), () => renderCalendar()], doc: [() => T("Documenti", "Documents"), () => renderDocs()], rss: [() => T("Notizie", "News"), () => renderRss()],
  pve: [() => "Proxmox", () => renderProxmox()], ha: [() => "Home Assistant", () => renderHA()],
};
// widget fai da te: aggiunti quando arrivano i dati / custom widgets: added when data arrives
function syncCustom() {
  Object.keys(WIDGETS).forEach(k => { if (/^c\d+$/.test(k)) delete WIDGETS[k]; });
  (D.custom || []).forEach(c => { WIDGETS[c.id] = [() => c.nome, () => renderCustom(c)]; WIDGET_LINK[c.id] = () => c.link || null; });
}
const BASE_LAYOUT = [["adg", 2], ["svc", 2], ["nas", 1], ["dev", 1], ["bak", 1], ["act", 1], ["pve", 2], ["ha", 1], ["cal", 1], ["doc", 1], ["rss", 2]];
// Classico: il NAS in primo piano, la pubblicità più piccola / Classic: the NAS first, ads smaller
const BASE_CLASSIC = [["nas", 2], ["svc", 2], ["dev", 1], ["bak", 1], ["adg", 1], ["cal", 1], ["act", 1], ["doc", 1], ["rss", 2], ["pve", 2], ["ha", 1]];
const defaultLayout = () => (D && theme() === "classic" ? BASE_CLASSIC : BASE_LAYOUT).concat(((D && D.custom) || []).map(c => [c.id, 1])).map(([id, w]) => ({ id, w, on: true }));
let EDIT = false, WORK = null, DRAG = null;
const WIDGET_LINK = {
  adg: () => D.link_adguard || D.link_pihole, svc: () => D.link_uptime, nas: () => D.link_truenas,
  bak: () => (D.link_truenas ? D.link_truenas.replace(/\/$/, "") + "/ui/data-protection" : null),
  cal: () => D.link_calendario || null, doc: () => D.link_paperless,
  pve: () => D.link_proxmox, ha: () => D.link_homeassistant,
};

// widget dei servizi non configurati: non compaiono / unconfigured services are hidden
const isActive = id => !D || !D.attivi || D.attivi.includes(id);

function normLayout(l) {
  const out = [], seen = new Set();
  (Array.isArray(l) ? l : []).forEach(x => {
    if (x && WIDGETS[x.id] && isActive(x.id) && !seen.has(x.id)) { seen.add(x.id); out.push({ id: x.id, w: [1, 2, 4].includes(x.w) ? x.w : 1, on: x.on !== false }); }
  });
  defaultLayout().forEach(x => { if (!seen.has(x.id) && isActive(x.id)) out.push({ ...x }); });
  return out;
}
const layout = () => (EDIT ? WORK : normLayout(D.layout && D.layout.length ? D.layout : defaultLayout()));

// righe della griglia: ogni riga piena, lo spazio libero va ai riquadri della riga (niente buchi)
// grid rows: every row full, free space goes to the widgets of that row (no holes)
const LIGHT = id => id === "cal" || id === "ha" || /^c\d+$/.test(id); // riquadri con poco contenuto / light widgets
const FILL_ROWS = true;
function packRows(vis) {
  const mid = matchMedia("(min-width:900px) and (max-width:1250px)").matches; // qui le piccole sono larghe 2 / here small ones span 2
  const rows = [];
  let row = [], used = 0;
  vis.forEach(x => {
    const w = mid && x.w === 1 ? 2 : Math.min(4, x.w);
    if (used + w > 4) { rows.push(row); row = []; used = 0; }
    row.push({ x, span: w }); used += w;
  });
  if (row.length) rows.push(row);
  // pagina normale: si riempiono i buchi; in modifica misure vere (FILL_ROWS = false per misure sempre vere)
  // normal view fills holes; edit mode shows real sizes (FILL_ROWS = false for real sizes everywhere)
  if (EDIT || !FILL_ROWS) return rows;
  rows.forEach(r => {
    let free = 4 - r.reduce((a, c) => a + c.span, 0);
    for (let i = r.length - 1; free > 0; i = (i - 1 + r.length) % r.length) { r[i].span++; free--; }
  });
  return rows;
}

const SPLIT = "<!--app-->"; // le app stanno tra i guasti (solo Classico, telefono) e i riquadri / the apps go between faults (Classic, phone) and widgets
function renderBento() {
  const L = layout(), vis = L.filter(x => x.on);
  let packed = packRows(vis);
  const cl = theme() === "classic" ? classicPlan(packed) : null; // Classico: guasti davanti, misure in dodicesimi / faults first, sizes in twelfths
  if (cl) packed = cl.packed;
  const rows = Math.max(1, packed.length);
  const spans = new Map(packed.flat().map(c => [c.x.id, c.span]));
  // ultima riga con soli riquadri leggeri: più bassa / last row with only light widgets: shorter
  const lastLight = packed.length > 1 && packed.at(-1).every(c => LIGHT(c.x.id));
  const tmpl = lastLight ? `repeat(${rows - 1},minmax(0,1fr)) minmax(0,.62fr)` : `repeat(${rows},minmax(0,1fr))`;
  const one = x => {
    let h = WIDGETS[x.id][1]();
    const link = !EDIT && WIDGET_LINK[x.id] && WIDGET_LINK[x.id]();
    h = h.replace('<section class="card ', `<section data-w="${x.id}"${link ? ` data-href="${esc(link)}"` : ""} style="grid-column:span ${spans.get(x.id) || x.w}" class="card w${x.w}${link ? " linked" : ""} `);
    if (cl) h = cl.deco(h, x.id);
    if (EDIT) {
      const tb = `<div class="edt"><span class="hdl" data-drag="${x.id}" title="${T("Trascina per spostare", "Drag to move")}">⠿</span><span class="sz">` +
        [[1, T("P", "S"), T("Piccola", "Small")], [2, "M", T("Media", "Medium")], [4, T("G", "L"), T("Grande", "Large")]].map(([n, l, t]) => `<button data-size="${x.id}:${n}" title="${t}" class="${n === x.w ? "sel" : ""}">${l}</button>`).join("") +
        `</span><button data-hide="${x.id}" title="${T("Nascondi", "Hide")}">✕</button></div>`;
      const i = h.indexOf("</div>"); // nella riga del titolo, a destra / in the title row, on the right
      h = h.slice(0, i) + tb + h.slice(i);
    }
    return h;
  };
  const list = packed.flat().map(c => c.x), up = cl ? cl.up : []; // up: sul telefono i guasti stanno sopra le app / on the phone faults go above the apps
  const body = list.filter(x => !up.includes(x.id)).map(one).join("");
  const top = up.length ? `<div class="bento up">${list.filter(x => up.includes(x.id)).map(one).join("")}</div>` : "";
  return top + SPLIT + `<div class="bento${EDIT ? " editing" : ""}" style="--rows:${rows};--tmpl:${tmpl}">${body}</div>`;
}

function renderEditBar() {
  if (!EDIT) return "";
  const hidden = WORK.filter(x => !x.on);
  return `<div class="edbar"><div class="edtxt">${T("<b>Modifica</b> · trascina ⠿ per spostare, P/M/G per la misura, ✕ per nascondere", "<b>Edit</b> · drag ⠿ to move, S/M/L to resize, ✕ to hide")}</div>
    ${hidden.length ? `<div class="edchips">${hidden.map(x => `<button data-show="${x.id}">+ ${WIDGETS[x.id][0]()}</button>`).join("")}</div>` : ""}
    <div class="edbtns"><button data-reset>${T("Ripristina", "Reset")}</button><button data-cancel>${T("Annulla", "Cancel")}</button><button data-done class="light">${T("Fine", "Done")}</button></div></div>`;
}

const api = (path, body) => fetch(path, { method: "POST", headers: { "X-Hommet": "1", "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function saveLayout(l) {
  const r = await api("/api/disposizione", { disposizione: l });
  if (!r.ok) throw new Error();
  D.layout = l;
}

// spegnimento e riavvio veri, dopo la conferma / the actual shutdown and restart, once confirmed
async function doShutdown(sd) {
  sd.dataset.busy = "1"; sd.textContent = T("Spegnimento…", "Shutting down…");
  try {
    const res = await api("/api/spegni", { id: sd.dataset.shutdown });
    const j = await res.json();
    if (!res.ok) throw new Error(j.errore || "error");
    sd.textContent = T("Si sta spegnendo", "Shutting down");
    setTimeout(load, 30000);
  } catch (err) { sd.textContent = T("Non riuscito: ", "Failed: ") + err.message; delete sd.dataset.busy; setTimeout(() => { sd.textContent = sd.dataset.label; }, 8000); }
}
async function doRestart(r) {
  const isBadge = r.classList.contains("badge");
  r.dataset.busy = "1"; r.textContent = isBadge ? "…" : T("Riavvio in corso…", "Restarting…");
  try {
    const res = await api("/api/riavvia", { app: r.dataset.restart });
    const j = await res.json();
    if (!res.ok) throw new Error(j.errore || "error");
    r.textContent = isBadge ? "✓" : T("Riavviato, torna verde tra poco", "Restarted, it will turn green shortly");
    setTimeout(load, 5000);
  } catch (err) { r.textContent = isBadge ? "✕" : T("Non riuscito: ", "Failed: ") + err.message; delete r.dataset.busy; }
}

document.addEventListener("click", async e => {
  if (e.target.closest("[data-settings]")) { e.preventDefault(); return window.openSetup && window.openSetup(false); }
  const go = e.target.closest("[data-goto]");
  if (go) {
    e.preventDefault();
    const el = document.getElementById(go.dataset.goto);
    if (el) { window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 24, behavior: "smooth" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
    return;
  }
  if (e.target.closest("[data-theme-next]") && D) {
    e.preventDefault();
    const prev = theme(), next = THEMES[(THEMES.indexOf(prev) + 1) % THEMES.length];
    D.tema = next; lastHtml = ""; render();
    try { const r = await api("/api/tema", { tema: next }); if (!r.ok) throw new Error(); }
    catch (err) { D.tema = prev; lastHtml = ""; render(); }
    return;
  }
  if (classicClick(e)) return;
  const lk = !EDIT && e.target.closest(".card.linked[data-href]");
  if (lk && !e.target.closest("a,button,[data-restart],[data-wake],[data-shutdown],input")) {
    if (window.getSelection && String(window.getSelection())) return;
    location.href = lk.dataset.href;
    return;
  }
  const sd = e.target.closest("[data-shutdown]");
  if (sd && D) {
    e.preventDefault(); e.stopPropagation();
    if (sd.dataset.busy) return;
    if (!sd.classList.contains("ask")) {
      sd.classList.add("ask"); sd.textContent = T("Sicuro? Tocca ancora", "Sure? Tap again");
      setTimeout(() => { if (sd.classList.contains("ask")) { sd.classList.remove("ask"); sd.textContent = sd.dataset.label; } }, 4000);
      return;
    }
    sd.classList.remove("ask");
    return doShutdown(sd);
  }
  const r = e.target.closest("[data-restart]");
  if (r && D) {
    e.preventDefault(); e.stopPropagation();
    if (r.dataset.busy) return;
    const isBadge = r.classList.contains("badge");
    if (!r.classList.contains("ask")) {
      r.classList.add("ask");
      r.textContent = isBadge ? "?" : T("Tocca di nuovo per confermare", "Tap again to confirm");
      setTimeout(() => { if (r.classList.contains("ask")) { r.classList.remove("ask"); r.textContent = isBadge ? "↻" : r.dataset.label; } }, 4000);
      return;
    }
    r.classList.remove("ask");
    return doRestart(r);
  }
  const b = e.target.closest("[data-edit],[data-size],[data-hide],[data-show],[data-reset],[data-cancel],[data-done]");
  if (!b || !D) return;
  if (b.hasAttribute("data-edit")) { WORK = EDIT ? null : normLayout(layout()); EDIT = !EDIT; return render(); } // prima la disposizione salvata, poi la modalità / saved layout first, then the mode
  if (!EDIT) return;
  e.preventDefault();
  if (b.dataset.size) { const [id, n] = b.dataset.size.split(":"); WORK.find(x => x.id === id).w = +n; }
  else if (b.dataset.hide) WORK.find(x => x.id === b.dataset.hide).on = false;
  else if (b.dataset.show) WORK.find(x => x.id === b.dataset.show).on = true;
  else if (b.hasAttribute("data-reset")) WORK = normLayout(defaultLayout());
  else if (b.hasAttribute("data-cancel")) { EDIT = false; WORK = null; }
  else if (b.hasAttribute("data-done")) {
    try { await saveLayout(WORK); EDIT = false; WORK = null; }
    catch (err) { b.textContent = T("Errore, riprova", "Error, try again"); return; }
  }
  render();
});

// luce che segue il puntatore sui riquadri (Respiro e Classico) / spotlight following the pointer on cards (Breath and Classic)
document.addEventListener("pointermove", e => {
  if (document.documentElement.classList.contains("t-journal")) return; // Respiro e Classico / Breath and Classic
  const c = e.target.closest && e.target.closest(".card");
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty("--mx", `${e.clientX - r.left}px`); c.style.setProperty("--my", `${e.clientY - r.top}px`);
}, { passive: true });
document.addEventListener("pointerdown", e => {
  const h = e.target.closest("[data-drag]");
  if (!h || !EDIT) return;
  e.preventDefault();
  const c = h.closest("[data-w]");
  DRAG = { id: h.dataset.drag, card: c };
  c.classList.add("dragging");
  h.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove", e => {
  if (!DRAG) return;
  const el = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset && x.dataset.w && x !== DRAG.card);
  if (!el) return;
  const ids = WORK.map(x => x.id), from = ids.indexOf(DRAG.id), to = ids.indexOf(el.dataset.w);
  if (from < 0 || to < 0 || from === to) return;
  const [it] = WORK.splice(from, 1);
  WORK.splice(to, 0, it);
  el.parentNode.insertBefore(DRAG.card, from < to ? el.nextSibling : el);
});
const endDrag = () => { if (DRAG) { DRAG.card.classList.remove("dragging"); DRAG = null; render(); } };
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

// ------------------------------------------------------------------ disegno / render
let lastTheme = null, introT = null;
let lastHtml = "", lastNode = null, lastScroll = 0, touching = false, pendingRender = null;
addEventListener("scroll", () => { lastScroll = Date.now(); }, { passive: true });
addEventListener("touchstart", () => { touching = true; }, { passive: true });
["touchend", "touchcancel"].forEach(t => addEventListener(t, () => { touching = false; lastScroll = Date.now(); }, { passive: true }));
// aggiornamento automatico: aspetta che il dito e lo scorrimento si fermino
// automatic refresh: wait until the finger and the scrolling have stopped
function renderWhenIdle() {
  clearTimeout(pendingRender);
  if (touching || holding() || Date.now() - lastScroll < 1200) { pendingRender = setTimeout(renderWhenIdle, 600); return; }
  render();
}

function render() {
  if (DRAG || window.SETUP_OPEN) return;
  const active = document.activeElement && document.activeElement.id === "q" ? document.getElementById("q").value : null;
  const th = theme();
  applyTheme(th);
  document.title = D.nome || "Hommet";
  if (th === "control") { // la sala di controllo si disegna da sola / the control room draws itself
    document.getElementById("app").innerHTML = ""; lastHtml = ""; lastNode = null; lastTheme = th; EDIT = false; WORK = null;
    renderSala(); markSeen();
    return;
  }
  const head = th === "journal" ? renderJournalHead() : th === "breath" ? renderBreathHead() : renderTop() + `<div class="heroRow">${classicHero()}</div>`;
  const html = head + renderBento().replace(SPLIT, () => renderApps()) + renderEditBar();
  // niente da cambiare: non ridisegniamo (evita il tremolio delle icone su iPhone)
  // nothing changed: don't rebuild the page (avoids icons flickering on iPhone)
  const app = document.getElementById("app");
  if (html === lastHtml && app.firstElementChild && app.firstElementChild === lastNode) return;
  const classic = th === "classic" && lastTheme === "classic", snap = classic ? classicBefore() : null;
  const BIG = ".card .huge, .card .big";
  const before = new Map([...app.querySelectorAll(BIG)].map(el => [el.closest(".card").id, el.textContent]));
  lastHtml = html;
  app.innerHTML = html;
  lastNode = app.firstElementChild;
  // numeri cambiati: piccola animazione / changed numbers: small animation
  if (before.size && !classic) app.querySelectorAll(BIG).forEach(el => { const o = before.get(el.closest(".card").id); if (o != null && o !== el.textContent) el.classList.add("bump"); });
  document.getElementById("app").classList.remove("plain");
  document.documentElement.classList.remove("free");
  document.getElementById("tab").style.display = "";
  if (active !== null) { const q = document.getElementById("q"); q.value = active; q.focus(); }
  bind();
  fitLists();
  if (th === "classic") classicAfter(snap);
  if (th === lastTheme) syncPhase(); // non durante l'ingresso / not during the intro
  if (th !== lastTheme) { // animazione d'ingresso solo all'apertura o al cambio tema / intro only on open or theme change
    lastTheme = th;
    document.documentElement.classList.add("intro");
    clearTimeout(introT); introT = setTimeout(() => document.documentElement.classList.remove("intro"), 2600);
  }
  markSeen();
}
function markSeen() {
  if (!firstRender) return;
  firstRender = false;
  setTimeout(() => { try { localStorage.setItem(LAST_SEEN_KEY, String(Date.now() / 1000)); } catch (e) {} }, 15000);
}

function fitLists() {
  document.querySelectorAll(".fit").forEach(el => {
    while (el.children.length > 1 && el.scrollHeight > el.clientHeight + 1) el.lastElementChild.remove();
  });
}
// su iPhone la barra di Safari cambia l'altezza mentre scorri: ridisegniamo solo se cambia la larghezza
// (o su PC grande, dove la pagina sta in una schermata)
// on iPhone the Safari bar changes the height while scrolling: rebuild only when the width changes
// (or on a big PC screen, where the page fits one screen)
let lastW = innerWidth;
addEventListener("resize", () => {
  const wChanged = innerWidth !== lastW;
  lastW = innerWidth;
  if (D && (wChanged || innerWidth >= 1280)) { lastHtml = ""; render(); }
});

function goSearch(text) {
  const q = text.trim();
  if (!q) return;
  const hit = allApps().filter(a => a.nome.toLowerCase().startsWith(q.toLowerCase()));
  location.href = hit.length === 1 ? hit[0].url : "https://www.google.com/search?q=" + encodeURIComponent(q);
}
function bind() {
  document.getElementById("cerca").onsubmit = e => { e.preventDefault(); goSearch(document.getElementById("q").value); };
  bindWake(document);
}
function bindWake(root) {
  root.querySelectorAll("[data-wake]").forEach(b => {
    b.onclick = async () => {
      const label = b.querySelector("[data-wl]");
      if (!b.classList.contains("ask")) {
        b.classList.add("ask"); label.textContent = T("Tocca di nuovo per confermare", "Tap again to confirm");
        setTimeout(() => { if (b.classList.contains("ask")) { b.classList.remove("ask"); label.textContent = T("Spento · tocca per accendere", "Off · tap to power on"); } }, 4000);
        return;
      }
      b.classList.remove("ask");
      try {
        const r = await api("/api/accendi", { id: b.dataset.wake });
        if (!r.ok) throw new Error();
        b.classList.add("sent"); label.textContent = T("Accensione inviata, attendi…", "Power-on sent, please wait…");
      } catch (e) { label.textContent = T("Invio non riuscito", "Could not send"); }
    };
  });
}

function showLogin(err) {
  applyTheme("classic");
  document.getElementById("tab").style.display = "none";
  document.getElementById("app").classList.add("plain");
  if (document.getElementById("login")) { if (err) document.getElementById("lerr").textContent = err; return; }
  document.getElementById("app").innerHTML = `<form id="login" class="card login"><div class="brand">Hommet</div>
    <label class="t2" for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" autofocus>
    <button class="btn light" type="submit">${T("Entra", "Sign in")}</button><div class="t2" id="lerr">${err || ""}</div></form>`;
  document.getElementById("login").addEventListener("submit", async e => {
    e.preventDefault();
    const r = await api("/api/login", { password: document.getElementById("pw").value });
    if (r.ok) { document.getElementById("app").innerHTML = ""; load(); }
    else if (r.status === 429) showLogin(T("Troppi tentativi: riprova tra 10 minuti", "Too many attempts: try again in 10 minutes"));
    else showLogin(T("Password sbagliata", "Wrong password"));
  });
}

async function load() {
  if (window.SETUP_OPEN) return;
  if (document.hidden && D) return; // pagina in background: nessuna richiesta / background tab: no requests
  try {
    const r = await fetch("/api/dati", { cache: "no-store" });
    if (r.status === 401) return showLogin();
    if (r.status === 403) { document.getElementById("app").innerHTML = `<div class="loading">${T("La prima configurazione si può fare solo dalla rete di casa (o da Tailscale).", "First setup can only be done from your home network (or Tailscale).")}</div>`; return; }
    D = await r.json();
    syncCustom();
    if (D.lingua && D.lingua !== LANG) setLang(D.lingua);
    if (D.primo_avvio && window.openSetup) return window.openSetup(true);
    const keepSent = [...document.querySelectorAll(".power.sent")].map(b => b.dataset.wake);
    if (touching || holding() || Date.now() - lastScroll < 1200) { renderWhenIdle(); return; } // stai scorrendo: dopo / you're scrolling: later
    render();
    keepSent.forEach(id => { const b = document.querySelector(`[data-wake="${id}"]`); if (b) { b.classList.add("sent"); b.querySelector("[data-wl]").textContent = T("Accensione inviata, attendi…", "Power-on sent, please wait…"); } });
  } catch (e) {
    if (!D) document.getElementById("app").innerHTML = `<div class="loading">${T("Non riesco a contattare il server di Hommet. Riprovo…", "Can't reach the Hommet server. Retrying…")}</div>`;
  }
}

document.addEventListener("keydown", e => {
  if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.getElementById("q")) { e.preventDefault(); document.getElementById("q").focus(); }
});
document.querySelectorAll("#tab a").forEach(a => {
  a.onclick = () => {
    document.querySelectorAll("#tab a").forEach(x => x.classList.toggle("sel", x === a));
    const el = document.getElementById(a.dataset.go);
    if (a.dataset.go === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 20, behavior: "smooth" });
  };
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });

setLang(LANG);
load();
setInterval(load, 30000);
setInterval(() => { const c = document.getElementById("clock"); if (c && D) c.textContent = longDate(new Date()); }, 20000);

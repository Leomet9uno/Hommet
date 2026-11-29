"use strict";
const ICON_CDN = "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/";
const ROUTER = '<svg viewBox="0 0 24 24" fill="none" stroke="#3a3833" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.01M11 16.5h.01M8 9a6 6 0 0 1 8 0M5.5 6.5a10 10 0 0 1 13 0"/></svg>';
const POWER = '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>';
const SEARCH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const EDIT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const MESI_L = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];

let D = null;          // ultimi dati
let firstRender = true;
const LAST_SEEN_KEY = "hommet_ultima_visita";
let lastSeen = 0;
try { lastSeen = +localStorage.getItem(LAST_SEEN_KEY) || 0; } catch (e) {}

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = n => (n == null ? "–" : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."));
const dec = (n, d = 1) => (n == null ? "–" : Number(n).toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pad = n => String(n).padStart(2, "0");
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const src = k => (D && D.fonti[k]) || {};

function since(ts) {
  const m = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
  if (m < 1) return "meno di un minuto";
  if (m === 1) return "1 minuto";
  if (m < 60) return `${m} minuti`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? "1 ora" : `${h} ore`;
  const g = Math.round(h / 24);
  return g === 1 ? "1 giorno" : `${g} giorni`;
}
function ago(ts) {
  const s = Date.now() / 1000 - ts;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min fa`;
  if (s < 86400) { const h = Math.round(s / 3600); return h === 1 ? "1 ora fa" : `${h} ore fa`; }
  const d = new Date(ts * 1000);
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "ieri";
  return `${d.getDate()} ${MESI_L[d.getMonth()]}`;
}
function when(ts) {
  const d = new Date(ts * 1000), today = new Date(), y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return hhmm(d);
  if (d.toDateString() === y.toDateString()) return `ieri ${hhmm(d)}`;
  return `${d.getDate()} ${MESI[d.getMonth()]} ${hhmm(d)}`;
}
function uptime(sec) {
  if (sec == null) return "–";
  const g = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600);
  return g ? `${g} g ${h} h` : `${h} h`;
}
const tib = b => (b == null ? null : b / 1024 ** 4);

// ------------------------------------------------------------ stato servizi
function monitors() { return (src("kuma").data || {}).monitor || []; }
const norm = x => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
function findMonitor(name) {
  if (!name) return null;
  const n = norm(name);
  return monitors().find(m => norm(m.nome).includes(n)) || null;
}
function allApps() { return (D.app || []).flatMap(g => g.app); }
function downList() {
  return monitors().filter(m => m.stato === 0).map(m => {
    const app = allApps().find(a => a.monitor && norm(m.nome).includes(norm(a.monitor)));
    return { nome: app ? app.nome : m.nome.replace(/^(HTTPS?|DNS|Ping|TCP|Keyword)\s+/i, ""), url: app && app.url, giu_da: m.giu_da, truenas: app && app.truenas };
  });
}

// ------------------------------------------------------------ pezzi di pagina
function card(id, title, right, body, cls = "") {
  return `<section class="card ${cls}" id="${id}"><div class="ch"><span class="eyebrow">${title}</span>${right || ""}</div>${body}</section>`;
}
function errBox(s, label) {
  if (s.data) return s.err ? `<div class="stale">Dati di ${since(s.at)} fa · ${esc(s.err)}</div>` : "";
  if (s.err) return `<div class="err">${label} non disponibile: ${esc(s.err)}</div>`;
  return `<div class="empty">In attesa dei dati…</div>`;
}

function greeting(h) {
  if (h >= 5 && h < 13) return "Buongiorno";
  if (h >= 13 && h < 18) return "Buon pomeriggio";
  if (h >= 18 && h < 23) return "Buonasera";
  return "Buonanotte";
}

function renderTop() {
  const t = src("truenas");
  let right;
  if (t.data && !t.err) right = `<span class="dot"></span>${esc(t.data.nome)} · acceso da ${since(Date.now() / 1000 - t.data.acceso_da)}`;
  else if (t.err) right = `<span class="dot bad"></span>NAS non raggiungibile`;
  else right = `<span class="dot"></span>…`;
  const parts = (D.nome || "Hommet").split(" ");
  const brand = parts.length > 1 ? `${esc(parts[0])} <em>${esc(parts.slice(1).join(" "))}</em>` : esc(D.nome);
  return `<div class="top" id="top"><div class="brand">${brand}</div>
    <form class="search" id="cerca" autocomplete="off">${SEARCH}<input id="q" placeholder="Cerca su Google o tra le app" enterkeyhint="search"><kbd>/</kbd></form>
    <div class="nasok">${right}</div><button class="edbtn" data-edit title="Modifica la disposizione">${EDIT_ICON}</button></div>`;
}

function renderHero() {
  const now = new Date();
  const who = D.persona || "";
  const down = downList();
  const tn = src("truenas").data;
  const nAll = tn ? tn.allarmi.length : 0;
  const bak = ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
  const bakKo = bak.filter(a => a.stato === "FAILED" || a.stato === "ABORTED");
  const adg = ((src("adguard").data || {}).istanze || []).filter(i => !i.ok);
  let msg, cta = "";
  if (down.length === 1) {
    msg = `La casa sta bene. Solo <b>${esc(down[0].nome)}</b> non risponde${down[0].giu_da ? ` da ${since(down[0].giu_da)}` : ""}.`;
    const d0 = down[0], rv = D.riavvio || {}, last = (D.riavvii || {})[d0.truenas] || 0;
    if (d0.truenas && d0.giu_da && last >= d0.giu_da) msg += ` L'ho riavviato alle ${hhmm(new Date(last * 1000))}, ma non risponde ancora.`;
    else if (d0.truenas && rv.attivo && d0.giu_da) msg += ` Se non riparte da solo, lo riavvio io alle <span class="mono">${hhmm(new Date((d0.giu_da + rv.minuti * 60) * 1000))}</span>.`;
  } else if (down.length > 1) {
    msg = `${down.slice(0, -1).map(d => `<b>${esc(d.nome)}</b>`).join(", ")} e <b>${esc(down.at(-1).nome)}</b> non rispondono.`;
  } else {
    msg = "La casa sta bene: tutti i servizi rispondono.";
  }
  const extra = [];
  if (adg.length) extra.push(`AdGuard ${adg.map(i => esc(i.nome)).join(" e ")} non risponde.`);
  if (bakKo.length) extra.push(`Un backup non è riuscito: <b>${esc(bakKo[0].nome)}</b>.`);
  const lc = x => x.charAt(0).toLowerCase() + x.slice(1);
  const gravi = tn ? tn.allarmi.filter(a => !a.lieve) : [];
  if (gravi.length) extra.push(`TrueNAS segnala: <b>${esc(lc(gravi[0].testo))}</b>${gravi.length > 1 ? ` e altri ${gravi.length - 1}` : ""}.`);
  else if (nAll) extra.push(`C'è ${tn.allarmi[0].testo.toLowerCase().startsWith("aggiornamento") ? "un " + esc(lc(tn.allarmi[0].testo)) : "un avviso di TrueNAS"}.`);
  if (extra.length) msg += " " + extra.join(" ");
  if (down.length) {
    const d = down[0];
    cta = d.truenas
      ? `<div class="cta"><button class="btn light" data-restart="${esc(d.truenas)}" data-label="↻ Riavvia ${esc(d.nome)}">↻ Riavvia ${esc(d.nome)}</button>${d.url ? `<a class="btn ghost" href="${esc(d.url)}">Apri ${esc(d.nome)}</a>` : ""}</div>`
      : `<div class="cta">${d.url ? `<a class="btn light" href="${esc(d.url)}">Apri ${esc(d.nome)}</a>` : ""}<a class="btn ghost" href="${esc(findAppUrl("Uptime") || "#")}">Vedi Uptime Kuma</a></div>`;
  } else if (nAll) {
    cta = `<div class="cta"><a class="btn ghost" href="${esc(findAppUrl("TrueNAS") || "#")}">Apri TrueNAS</a></div>`;
  }
  const date = `${GIORNI[now.getDay()]} ${now.getDate()} ${MESI_L[now.getMonth()]} · ${hhmm(now)}`;
  return `<div class="hero"><div class="eyebrow mono" id="clock">${date}</div>
    <h1>${who ? `${greeting(now.getHours())},<br><em>${esc(who)}.</em>` : `<em>${greeting(now.getHours())}.</em>`}</h1>
    <p class="lede">${msg}</p>${cta}</div>`;
}
function findAppUrl(n) { const a = allApps().find(x => x.nome === n); return a && a.url; }

function ringsSvg(size, data) {
  const c = size / 2, sw = 12 * size / 240;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` + data.map(([r, p, col]) => {
    const rr = r * size / 240, L = 2 * Math.PI * rr;
    const v = Math.max(0, Math.min(1, isFinite(p) ? p : 0));
    return `<circle cx="${c}" cy="${c}" r="${rr}" fill="none" stroke="${col}" stroke-opacity=".18" stroke-width="${sw}"/>` +
      (v > 0 ? `<circle cx="${c}" cy="${c}" r="${rr}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(L * v - 0.01).toFixed(2)} ${L.toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>` : "");
  }).join("") + "</svg>";
}
function renderRings() {
  // riepilogo in parole: verdetto + tre righe (servizi, backup, blocco pubblicità)
  const mons = monitors(), down = downList();
  const on = mons.filter(m => m.stato === 1 || m.stato === 3).length;
  const bak = ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
  const adg = (src("adguard").data || {}).istanze || [];
  const adgOk = adg.filter(i => i.ok).length;
  const rows = [];
  // servizi
  if (!isActive("svc")) { /* Uptime Kuma non configurato */ }
  else if (!mons.length) rows.push(["?", "Servizi", "dati non disponibili", ""]);
  else if (!down.length) rows.push(["ok", "Servizi", `${on} su ${mons.length} rispondono`, ""]);
  else if (down.length === 1) rows.push(["ko", "Servizi", `${esc(down[0].nome)} non risponde${down[0].giu_da ? " da " + since(down[0].giu_da) : ""}`, ""]);
  else rows.push(["ko", "Servizi", `${down.slice(0, 2).map(d => esc(d.nome)).join(" e ")}${down.length > 2 ? ` e altri ${down.length - 2}` : ""} non rispondono`, ""]);
  // backup
  const ko = bak.filter(a => a.stato === "FAILED" || a.stato === "ABORTED");
  const run = bak.filter(a => a.stato === "RUNNING");
  const recent = bak.length && bak.every(a => a.fine && Date.now() / 1000 - a.fine < 36 * 3600);
  const orari = bak.filter(a => a.orario != null).map(a => `${pad(a.orario)}:${pad(a.minuto || 0)}`).join(" · ");
  if (!isActive("bak")) { /* TrueNAS non configurato */ }
  else if (!bak.length) rows.push(["?", "Backup", "nessuna attività di backup in cloud", ""]);
  else if (ko.length) rows.push(["ko", "Backup", `${esc(ko.map(a => a.nome).join(" e "))} non ${ko.length > 1 ? "riusciti" : "riuscito"}`, orari]);
  else if (run.length) rows.push(["wait", "Backup", "in corso adesso…", orari]);
  else if (recent) rows.push(["ok", "Backup", `riusciti stanotte, ${bak.length} su ${bak.length}`, orari]);
  else rows.push(["warn", "Backup", "nessun backup nelle ultime 36 ore", orari]);
  // blocco pubblicità
  if (!isActive("adg")) { /* AdGuard non configurato */ }
  else if (!adg.length) rows.push(["?", "Blocco pubblicità", "dati non disponibili", ""]);
  else if (adgOk === adg.length) rows.push(["ok", "Blocco pubblicità", `attivo su ${adg.length === 1 ? "1 server" : adg.length + " server"}`, ""]);
  else if (adgOk) rows.push(["warn", "Blocco pubblicità", `attivo su ${adgOk} di ${adg.length}: ${esc(adg.filter(i => !i.ok).map(i => i.nome).join(", "))} spento`, ""]);
  else rows.push(["ko", "Blocco pubblicità", "spento ovunque", ""]);
  const bad = rows.filter(r => r[0] === "ko" || r[0] === "warn").length;
  if (!rows.length) return `<section class="card ringcard stato"><div class="sv-v wait"><i>…</i>Nessun servizio collegato</div><div class="t2">Aggiungi i tuoi servizi in <span class="mono">config/impostazioni.json</span>.</div></section>`;
  const unknown = rows.every(r => r[0] === "?");
  const verdict = unknown ? `<div class="sv-v wait"><i>…</i>In attesa dei dati</div>` : bad ? `<div class="sv-v ko"><i>!</i>${bad === 1 ? "1 cosa da controllare" : bad + " cose da controllare"}</div>`
    : `<div class="sv-v"><i>✓</i>Tutto funziona</div>`;
  const ic = { ok: "✓", ko: "✕", warn: "!", wait: "…", "?": "?" };
  return `<section class="card ringcard stato">${verdict}` + rows.map(([k, n, d, t]) =>
    `<div class="sv-r ${k}"><span class="sv-i">${ic[k]}</span><span class="sv-t"><span class="sv-n">${n}</span><span class="sv-d">${d}</span></span>${t ? `<span class="sv-o">${t}</span>` : ""}</div>`).join("") + `</section>`;
}

function renderApps() {
  return `<section class="card appbar" id="appbar">` + (D.app || []).map(g =>
    `<div class="grp" style="--n:${g.app.length}"><div class="eyebrow">${esc(g.gruppo)}</div><div class="gi">` +
    g.app.map(a => {
      const m = findMonitor(a.monitor);
      const st = a.truenas && ((src("truenas").data || {}).app || {})[a.truenas];
      const down = (m && m.stato === 0) || st === "CRASHED";
      const ic = a.icona === "router" ? ROUTER
        : a.icona ? `<img src="${a.icona.startsWith("http") ? esc(a.icona) : ICON_CDN + esc(a.icona) + ".png"}" alt="" loading="lazy" onerror="this.outerHTML='<span class=ini>${esc(a.nome.slice(0, 2))}</span>'">`
          : `<span class="ini">${esc(a.nome.slice(0, 2))}</span>`;
      return `<a class="app${down ? " down" : ""}" href="${esc(a.url)}" title="${esc(a.nome)}${down ? " · non risponde" : ""}"><span class="tile">${ic}${down ? (a.truenas ? `<button class="badge" data-restart="${esc(a.truenas)}" title="Riavvia ${esc(a.nome)}">↻</button>` : '<b class="badge">!</b>') : ""}</span><span class="al">${esc(a.nome)}</span></a>`;
    }).join("") + `</div></div>`).join("") + `</section>`;
}

function renderAdguard() {
  const s = src("adguard"), d = s.data;
  if (!d) return card("w-adg", "Pubblicità bloccate · 24 ore", '<span class="t2">AdGuard</span>', errBox(s, "AdGuard"), "adg");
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
  const bars = q.map((v, j) => `<div class="bc" title="${num(v)} richieste, ${num(b[j])} bloccate"><i style="height:${Math.max(2, v / max * 100).toFixed(1)}%"><u style="height:${v ? (b[j] / v * 100).toFixed(1) : 0}%"></u></i></div>`).join("");
  const now = new Date(), labels = [];
  for (let k = 0; k < 7; k++) {
    const back = 23 - k * 4;
    labels.push(back <= 0 ? "ora" : pad(new Date(now - back * 3600e3).getHours()));
  }
  labels[6] = "ora";
  const right = ko.length ? `<span class="chip coral">${ko.map(i => esc(i.nome)).join(", ")} giù</span>` : '<span class="t2">AdGuard</span>';
  const pct = req ? dec(blk / req * 100, 0) : "0";
  const tops = {};
  ok.forEach(i => (i.top_bloccati || []).forEach(([k, v]) => { tops[k] = (tops[k] || 0) + v; }));
  const top = Object.entries(tops).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const topHtml = top.length ? `<div class="adtopl"><div class="t2">Più bloccati</div>${top.map(([k, v]) => `<div><span title="${esc(k)}">${esc(k.replace(/^www\./, ""))}</span><b>${num(v)}</b></div>`).join("")}</div>` : "";
  return card("w-adg", "Pubblicità bloccate · 24 ore", right,
    `<div class="adtop"><div class="huge serif">${num(blk)}</div>${topHtml}<div class="t2">su ${num(req)} richieste<br>della casa · <b>${pct}%</b></div></div>
     <div class="bars">${bars}</div><div class="axis mono">${labels.map(l => `<span>${l}</span>`).join("")}</div>${s.err ? errBox(s, "AdGuard") : ""}`, "adg");
}

function renderServices() {
  const s = src("kuma"), mons = monitors();
  if (!mons.length) return card("w-svc", "Servizi · ultime 24 ore", "", errBox(s, "Uptime Kuma"), "svc");
  const small = matchMedia("(max-width:899px)").matches;
  const nDown = mons.filter(m => m.stato === 0).length;
  const right = nDown ? `<span class="chip coral">${nDown === 1 ? "1 non risponde" : nDown + " non rispondono"}</span>` : '<span class="chip sage">tutti online</span>';
  const rows = mons.map(m => {
    let h = m.storia || [];
    if (small) h = h.slice(-16);
    const cells = h.map(v => `<i class="${v == null ? "n" : v === 0 ? "bad" : v === 2 ? "warn" : v === 3 ? "mnt" : ""}"></i>`).join("");
    const up = m.uptime24 == null ? "–" : m.uptime24 >= 0.9995 ? "100%" : dec(m.uptime24 * 100, 1) + "%";
    return `<div class="sr${m.stato === 0 ? " alert" : ""}" title="${esc(m.ultimo_msg || "")}"><span class="sn">${esc(m.nome.replace(/^(HTTPS?|DNS|Ping|TCP|Keyword)\s+/i, ""))}</span><span class="st">${cells}</span><span class="sp">${up}</span></div>`;
  }).join("");
  return card("w-svc", "Servizi · ultime 24 ore", right, rows + (s.err ? errBox(s, "Uptime Kuma") : ""), "svc");
}

function renderNas() {
  const s = src("truenas"), t = s.data, sc = src("scrutiny").data;
  if (!t) return card("w-nas", "NAS", "", errBox(s, "TrueNAS"), "nas");
  const nA = t.allarmi.length, lievi = nA && t.allarmi.every(a => a.lieve);
  const tip = esc(t.allarmi.map(a => a.testo + (a.originale && a.originale !== a.testo ? " — " + a.originale : "")).join("\n"));
  const right = lievi ? `<span class="chip info" title="${tip}">${nA === 1 ? "1 avviso" : nA + " avvisi"}</span>`
    : nA ? `<span class="chip amber" title="${tip}">${nA === 1 ? "1 allarme" : nA + " allarmi"}</span>`
    : t.sano === false ? '<span class="chip coral">pool non sano</span>' : '<span class="chip sage">sano</span>';
  const used = tib(t.usato), tot = tib(t.totale);
  const p = used && tot ? used / tot * 100 : 0;
  const nd = n => (n === 1 ? "1 disco" : n + " dischi");
  const disks = sc ? (sc.guasti ? `<span style="color:var(--coral-ink)">Scrutiny · ${nd(sc.guasti)} con problemi</span>` : `Scrutiny · ${nd(sc.sani)} sani`) : "Scrutiny · –";
  const chips = sc && sc.dischi && sc.dischi.length ? `<div class="disks">${sc.dischi.map(x => `<span class="dk${x.stato ? " bad" : ""}" title="${esc(x.modello)}"><b>${esc(x.nome)}</b>${x.temp ? x.temp + "°" : "–"}</span>`).join("")}</div>` : "";
  const first = t.allarmi.find(a => !a.lieve) || t.allarmi[0];
  const alarm = nA ? `<div class="alm${lievi ? " lieve" : ""}" title="${tip}">${lievi ? "↑" : "⚠"} ${esc(first.testo)}${nA > 1 ? ` <span>e altri ${nA - 1}</span>` : ""}</div>` : "";
  return card("w-nas", esc(t.nome), right,
    `<div class="big serif">${used != null ? dec(used, 1) : "–"} <small>TiB usati</small></div>
     <div class="t2">su ${tot != null ? dec(tot, 1) : "–"} TiB${t.stato_pool ? " · " + esc(t.stato_pool) : ""}</div>
     <div class="cap"><i style="width:${p.toFixed(1)}%"></i></div>${chips}${alarm}
     <div class="kv"><div><span>Carico</span><b>${t.carico != null ? dec(t.carico, 2) : "–"}</b></div>
     <div><span>Dischi</span><b>${sc && sc.temp_max ? sc.temp_max + "°" : "–"}</b></div>
     <div><span>Acceso da</span><b>${uptime(t.acceso_da)}</b></div></div>
     <div class="t2" style="margin-top:12px">${disks}</div>${s.err ? errBox(s, "TrueNAS") : ""}`, "nas");
}

function health(x) {
  // salute dei Raspberry: valori in giallo/rosso se c'è da preoccuparsi
  const parts = [], warn = [];
  const lvl = (v, a, b) => v >= b ? "hk" : v >= a ? "hw" : "";
  if (x.temp != null) { const c = lvl(x.temp, 70, 80); parts.push(`<b class="${c}">${x.temp}°</b>`); if (c) warn.push("caldo"); }
  if (x.ram_tot_mb) { const u = Math.round(100 - 100 * x.ram_libera_mb / x.ram_tot_mb), c = lvl(u, 85, 95); parts.push(`RAM <b class="${c}">${u}%</b>`); if (c) warn.push("RAM piena"); }
  if (x.sd_tot_gb) { const u = Math.round(100 - 100 * x.sd_libera_gb / x.sd_tot_gb), c = lvl(u, 80, 90); parts.push(`SD <b class="${c}">${u}%</b>`); if (c) warn.push("microSD piena"); }
  if (x.corrente_bassa || x.rallentato) { parts.push('<b class="hk">⚡ alimentazione</b>'); warn.push("alimentazione debole"); }
  else if (x.corrente_bassa_prima) parts.push('<b class="hw" title="Tensione bassa da quando è acceso: controlla alimentatore e cavo">⚡</b>');
  return { html: parts.join(" · "), warn };
}

function renderDevices() {
  const s = src("dispositivi"), d = s.data;
  if (!d) return card("w-dev", "Dispositivi", "", errBox(s, "Dispositivi"), "devc");
  const warns = [];
  const rows = d.lista.map(x => {
    const h = health(x);
    if (x.online && h.warn.length) warns.push(`${x.nome.replace("Raspberry ", "")}: ${h.warn.join(", ")}`);
    const sub = h.html && x.online ? h.html : esc(x.descr);
    if (x.wol && !x.online) {
      return `<button class="power" data-wake="${esc(x.id)}"><span class="pb">${POWER}</span><span><span class="t1">${esc(x.nome)}</span><br><span class="t2" data-wl>Spento · tocca per accendere</span></span></button>`;
    }
    const st = x.online ? '<span class="on">online</span>' : x.online === false ? '<span class="off">spento</span>' : '<span class="off">?</span>';
    return `<div class="dv" title="${esc(x.descr)}"><div><div class="t1">${esc(x.nome)}</div><div class="t2 hl">${sub}</div></div>${st}</div>`;
  }).join("");
  const chip = warns.length ? `<span class="chip amber" title="${esc(warns.join(" · "))}">attenzione</span>` : "";
  return card("w-dev", "Dispositivi", chip, rows, "devc");
}

function gbs(b, whole) {
  if (b == null) return "–";
  if (whole && b >= 1e12) return `${Math.round(b / 1.0995e12)} TB`; // taglia del pacchetto (es. BX11 = 1 TB)
  const g = b / 1e9;
  return g >= 1000 ? `${(g / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 })} TB` : `${Math.round(g)} GB`;
}

function renderBackup() {
  const s = src("backup"), d = s.data;
  if (!d) return card("w-bak", "Backup", "", errBox(s, "Backup"), "bak");
  const list = d.attivita.filter(a => a.attiva);
  const ko = list.filter(a => a.stato === "FAILED" || a.stato === "ABORTED");
  const run = list.filter(a => a.stato === "RUNNING");
  const recent = list.every(a => a.fine && Date.now() / 1000 - a.fine < 36 * 3600);
  let head, chip;
  if (ko.length) { head = `<div class="serif mid bad">Un backup<br><em>non è riuscito.</em></div>`; chip = '<span class="chip coral">errore</span>'; }
  else if (run.length) { head = `<div class="serif mid">Backup<br><em>in corso…</em></div>`; chip = '<span class="chip amber">in corso</span>'; }
  else if (recent && list.length) { head = `<div class="serif mid">Stanotte è stato<br><em>salvato tutto.</em></div>`; chip = '<span class="chip sage">✓ ok</span>'; }
  else { head = `<div class="serif mid bad">Backup<br><em>non recente.</em></div>`; chip = '<span class="chip amber">controlla</span>'; }
  const rows = list.map(a => {
    const t = a.inizio ? hhmm(new Date(a.inizio * 1000)) : a.fine ? hhmm(new Date(a.fine * 1000)) : "–";
    const res = a.stato === "SUCCESS" ? (a.durata_s ? `${Math.max(1, Math.round(a.durata_s / 60))} min` : "ok")
      : a.stato === "RUNNING" ? "in corso" : a.stato ? `<span class="ko">${a.stato === "FAILED" ? "errore" : esc(a.stato.toLowerCase())}</span>` : "mai eseguito";
    return `<div><span class="mono">${t}</span>${esc(a.nome)}<b${a.stato === "FAILED" ? ' class="ko"' : ""}>${res}</b></div>`;
  }).join("");
  const hist = list.filter(a => (a.storia || []).length).map(a => `<div class="bh"><span>${esc(a.nome)}</span><span class="bd">${Array.from({ length: 14 }, (_, i) => { const h = a.storia[a.storia.length - 14 + i]; return `<i class="${h ? (h.ok ? "ok" : "ko") : ""}" title="${h ? when(h.t) : ""}"></i>`; }).join("")}</span></div>`).join("");
  const next = list.filter(a => a.orario != null).map(a => `${pad(a.orario)}:${pad(a.minuto || 0)}`).join(" e ");
  const hz = src("hetzner").data;
  let space = "";
  if (hz && hz.configurato && hz.usato != null && hz.totale) {
    const pc = Math.min(100, Math.round(100 * hz.usato / hz.totale)), c = pc >= 90 ? "hk" : pc >= 75 ? "hw" : "";
    space = `<div class="hz" title="Dati ${gbs(hz.dati)} · snapshot ${gbs(hz.snapshot)}"><div class="t2"><span>Spazio Hetzner</span><b class="${c}">${gbs(hz.usato)} di ${gbs(hz.totale, true)}</b></div><div class="hzb"><i class="${c}" style="width:${Math.max(pc, 1)}%"></i></div></div>`;
  }
  return card("w-bak", "Backup", chip, `${head}${space}<div class="bl">${rows}</div>${hist ? `<div class="bhs"><div class="t2">Ultime 14 esecuzioni</div>${hist}</div>` : ""}${next ? `<div class="t2" style="margin-top:16px">Prossimi: ${next}</div>` : ""}${s.err ? errBox(s, "Backup") : ""}`, "bak");
}

function renderActivity() {
  const ev = (D.eventi || []).slice(0, 12);
  const col = { errore: "#F07A62", ok: "#4FB083", info: "#2F4BDB" };
  const body = ev.length ? '<div class="fit">' + ev.map(e => `<div class="ac"><i style="background:${col[e.tipo] || col.info}"></i><div><div class="t1">${esc(e.testo)}</div><div class="t2">${when(e.t)}</div></div></div>`).join("") + "</div>"
    : `<div class="empty">Ancora niente da segnalare.</div>`;
  return card("w-act", "Attività", "", body, "act");
}

function renderCalendar() {
  const s = src("calendario"), d = s.data;
  const right = D.link_calendario ? `<a class="t2" href="${esc(D.link_calendario)}">Calendario →</a>` : "";
  if (!d) return card("w-cal", "Prossimi appuntamenti", right, errBox(s, "Calendario"), "cal");
  const small = matchMedia("(max-width:899px)").matches;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const big = matchMedia("(min-width:1280px) and (min-height:760px)").matches;
  const evs = d.eventi.slice(0, small ? 4 : big ? 12 : 3).map(e => {
    const dt = new Date(e.inizio);
    const day = new Date(dt); day.setHours(0, 0, 0, 0);
    const diff = Math.round((day - today) / 864e5);
    const lab = diff <= 0 ? "OGGI" : diff === 1 ? "DOMANI" : GIORNI[dt.getDay()].toUpperCase();
    const h = e.tutto_il_giorno ? "tutto il giorno" : hhmm(dt);
    return `<div class="evc"><div class="evbar" style="background:${esc(e.colore)}"></div><div class="evd">${lab}<b>${dt.getDate()}</b></div><div><div class="evt">${esc(e.titolo)}</div><div class="evh">${h}</div></div></div>`;
  }).join("");
  let empty = `<div class="empty">Nessun appuntamento nei prossimi ${d.giorni || 10} giorni.</div>`;
  if (!evs && d.prossimo) {
    const p = d.prossimo, dt = new Date(p.inizio);
    const diff = Math.round((new Date(dt).setHours(0, 0, 0, 0) - today) / 864e5);
    empty = `<div class="empty">Niente nei prossimi ${d.giorni || 10} giorni. Il prossimo è tra ${diff} giorni:</div>
      <div class="evs"><div class="evc"><div class="evbar" style="background:${esc(p.colore)}"></div><div class="evd">${MESI[dt.getMonth()].toUpperCase()}<b>${dt.getDate()}</b></div><div><div class="evt">${esc(p.titolo)}</div><div class="evh">${GIORNI[dt.getDay()]} · ${p.tutto_il_giorno ? "tutto il giorno" : hhmm(dt)}</div></div></div></div>`;
  }
  return card("w-cal", "Prossimi appuntamenti", right, evs ? `<div class="evs fit">${evs}</div>` : empty, "cal");
}

function renderDocs() {
  const s = src("paperless"), d = s.data;
  const pl = findAppUrl("Paperless");
  const right = pl ? `<a class="t2" href="${esc(pl)}">Paperless →</a>` : "";
  if (!d) return card("w-doc", "Ultimi documenti", right, errBox(s, "Paperless"), "docs");
  const small = matchMedia("(max-width:899px)").matches;
  const icon = ICON_CDN + "paperless-ngx.png";
  const big = matchMedia("(min-width:1280px) and (min-height:760px)").matches;
  const rows = d.documenti.slice(0, small ? 4 : big ? 10 : 3).map(x => {
    const ts = x.data ? Date.parse(x.data) / 1000 : null;
    const tag = x.tag ? `<span class="tag" style="--c:${esc(x.tag.colore)}">${esc(x.tag.nome)}</span>` : "";
    return `<a class="dr" href="${esc(x.link)}"><span class="dic"><img src="${icon}" alt=""></span><span class="dt"><span class="t1" style="display:block">${esc(x.titolo)}</span><span class="t2">${ts ? ago(ts) : ""}</span></span>${tag}</a>`;
  }).join("");
  return card("w-doc", "Ultimi documenti", right, rows ? `<div class="fit">${rows}</div>` : '<div class="empty">Nessun documento.</div>', "docs");
}

function renderRss() {
  const s = src("rss"), d = s.data;
  if (!d) return card("w-rss", esc(D.titolo_rss || "Notizie"), "", errBox(s, "Feed"), "rss");
  const small = matchMedia("(max-width:899px)").matches;
  // un articolo per fonte prima, poi gli altri
  const seen = new Set(), first = [], rest = [];
  d.articoli.forEach(a => (seen.has(a.fonte) ? rest : (seen.add(a.fonte), first)).push(a));
  const list = first.concat(rest).slice(0, small ? 5 : 4);
  const items = list.map(a => {
    const isNew = lastSeen && a.data && a.data > lastSeen;
    const img = a.immagine ? `<img src="${esc(a.immagine)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
    return `<a class="art" href="${esc(a.link)}" target="_blank" rel="noopener"><div class="thumb"><span class="ph">${esc(a.fonte[0])}</span>${img}${isNew ? '<span class="nw">nuovo</span>' : ""}</div>
      <div class="src"><b>${esc(a.fonte)}</b> · ${a.data ? ago(a.data) : ""}</div><div class="at">${esc(a.titolo)}</div></a>`;
  }).join("");
  return card("w-rss", esc(D.titolo_rss || "Notizie"), `<span class="t2">${esc(d.fonti.join(", "))}</span>`, `<div class="arts">${items}</div>`, "rss");
}

// ------------------------------------------------------------ disposizione
const WIDGETS = {
  adg: ["AdGuard", () => renderAdguard()], svc: ["Servizi", () => renderServices()], nas: ["NAS", () => renderNas()],
  dev: ["Dispositivi", () => renderDevices()], bak: ["Backup", () => renderBackup()], act: ["Attività", () => renderActivity()],
  cal: ["Appuntamenti", () => renderCalendar()], doc: ["Documenti", () => renderDocs()], rss: ["Notizie", () => renderRss()],
};
const DEFAULT_LAYOUT = [["adg", 2], ["svc", 2], ["nas", 1], ["dev", 1], ["bak", 1], ["act", 1], ["cal", 1], ["doc", 1], ["rss", 2]]
  .map(([id, w]) => ({ id, w, on: true }));
let EDIT = false, WORK = null, DRAG = null;
const WIDGET_LINK = {
  adg: () => findAppUrl("AdGuard"), svc: () => findAppUrl("Uptime"), nas: () => findAppUrl("TrueNAS"),
  bak: () => (findAppUrl("TrueNAS") ? findAppUrl("TrueNAS").replace(/\/$/, "") + "/ui/data-protection" : null),
  cal: () => D.link_calendario || null, doc: () => findAppUrl("Paperless"),
};

// widget dei servizi non configurati: non compaiono
const isActive = id => !D || !D.attivi || D.attivi.includes(id);

function normLayout(l) {
  const out = [], seen = new Set();
  (Array.isArray(l) ? l : []).forEach(x => {
    if (x && WIDGETS[x.id] && isActive(x.id) && !seen.has(x.id)) { seen.add(x.id); out.push({ id: x.id, w: [1, 2, 4].includes(x.w) ? x.w : 1, on: x.on !== false }); }
  });
  DEFAULT_LAYOUT.forEach(x => { if (!seen.has(x.id) && isActive(x.id)) out.push({ ...x }); });
  return out;
}
const layout = () => (EDIT ? WORK : normLayout(D.layout && D.layout.length ? D.layout : DEFAULT_LAYOUT));

function renderBento() {
  const L = layout(), vis = L.filter(x => x.on);
  const cells = vis.reduce((a, x) => a + x.w, 0);
  const rows = Math.max(1, Math.ceil(cells / 4));
  const body = vis.map(x => {
    let h = WIDGETS[x.id][1]();
    const link = !EDIT && WIDGET_LINK[x.id] && WIDGET_LINK[x.id]();
    h = h.replace('<section class="card ', `<section data-w="${x.id}"${link ? ` data-href="${esc(link)}"` : ""} style="grid-column:span ${x.w}" class="card w${x.w}${link ? " linked" : ""} `);
    if (EDIT) {
      const tb = `<div class="edt"><span class="hdl" data-drag="${x.id}" title="Trascina per spostare">⠿</span><span class="sz">` +
        [[1, "P", "Piccola"], [2, "M", "Media"], [4, "G", "Grande"]].map(([n, l, t]) => `<button data-size="${x.id}:${n}" title="${t}" class="${n === x.w ? "sel" : ""}">${l}</button>`).join("") +
        `</span><button data-hide="${x.id}" title="Nascondi">✕</button></div>`;
      const i = h.indexOf(">") + 1;
      h = h.slice(0, i) + tb + h.slice(i);
    }
    return h;
  }).join("");
  return `<div class="bento${EDIT ? " editing" : ""}" style="--rows:${rows}">${body}</div>`;
}

function renderEditBar() {
  if (!EDIT) return "";
  const hidden = WORK.filter(x => !x.on);
  return `<div class="edbar"><div class="edtxt"><b>Modifica</b> · trascina ⠿ per spostare, P/M/G per la misura, ✕ per nascondere</div>
    ${hidden.length ? `<div class="edchips">${hidden.map(x => `<button data-show="${x.id}">+ ${WIDGETS[x.id][0]}</button>`).join("")}</div>` : ""}
    <div class="edbtns"><button data-reset>Ripristina</button><button data-cancel>Annulla</button><button data-done class="light">Fine</button></div></div>`;
}

async function saveLayout(l) {
  const r = await fetch("/api/disposizione", { method: "POST", headers: { "X-Hommet": "1", "Content-Type": "application/json" }, body: JSON.stringify({ disposizione: l }) });
  if (!r.ok) throw new Error();
  D.layout = l;
}

document.addEventListener("click", async e => {
  const lk = !EDIT && e.target.closest(".card.linked[data-href]");
  if (lk && !e.target.closest("a,button,[data-restart],[data-wake],input")) {
    if (window.getSelection && String(window.getSelection())) return;
    location.href = lk.dataset.href;
    return;
  }
  const r = e.target.closest("[data-restart]");
  if (r && D) {
    e.preventDefault(); e.stopPropagation();
    if (r.dataset.busy) return;
    const isBadge = r.classList.contains("badge");
    if (!r.classList.contains("ask")) {
      r.classList.add("ask");
      r.textContent = isBadge ? "?" : "Tocca di nuovo per confermare";
      setTimeout(() => { if (r.classList.contains("ask")) { r.classList.remove("ask"); r.textContent = isBadge ? "↻" : r.dataset.label; } }, 4000);
      return;
    }
    r.classList.remove("ask"); r.dataset.busy = "1"; r.textContent = isBadge ? "…" : "Riavvio in corso…";
    try {
      const res = await fetch("/api/riavvia", { method: "POST", headers: { "X-Hommet": "1", "Content-Type": "application/json" }, body: JSON.stringify({ app: r.dataset.restart }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.errore || "errore");
      r.textContent = isBadge ? "✓" : "Riavvio avviato, attendi un minuto";
      setTimeout(load, 5000);
    } catch (err) { r.textContent = isBadge ? "✕" : "Non riuscito: " + err.message; delete r.dataset.busy; }
    return;
  }
  const b = e.target.closest("[data-edit],[data-size],[data-hide],[data-show],[data-reset],[data-cancel],[data-done]");
  if (!b || !D) return;
  if (b.hasAttribute("data-edit")) { EDIT = !EDIT; WORK = EDIT ? normLayout(layout()) : null; if (!EDIT) WORK = null; return render(); }
  if (!EDIT) return;
  e.preventDefault();
  if (b.dataset.size) { const [id, n] = b.dataset.size.split(":"); WORK.find(x => x.id === id).w = +n; }
  else if (b.dataset.hide) WORK.find(x => x.id === b.dataset.hide).on = false;
  else if (b.dataset.show) WORK.find(x => x.id === b.dataset.show).on = true;
  else if (b.hasAttribute("data-reset")) WORK = normLayout(DEFAULT_LAYOUT);
  else if (b.hasAttribute("data-cancel")) { EDIT = false; WORK = null; }
  else if (b.hasAttribute("data-done")) {
    try { await saveLayout(WORK); EDIT = false; WORK = null; }
    catch (err) { b.textContent = "Errore, riprova"; return; }
  }
  render();
});

document.addEventListener("pointerdown", e => {
  const h = e.target.closest("[data-drag]");
  if (!h || !EDIT) return;
  e.preventDefault();
  const card = h.closest("[data-w]");
  DRAG = { id: h.dataset.drag, card };
  card.classList.add("dragging");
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

// ------------------------------------------------------------------ disegno
function render() {
  if (DRAG) return;
  const active = document.activeElement && document.activeElement.id === "q" ? document.getElementById("q").value : null;
  const html = renderTop() +
    `<div class="heroRow">${renderHero()}${renderRings()}</div>` +
    renderApps() +
    renderBento() + renderEditBar();
  document.getElementById("app").innerHTML = html;
  document.title = D.nome || "Hommet";
  if (active !== null) { const q = document.getElementById("q"); q.value = active; q.focus(); }
  bind();
  fitLists();
  if (firstRender) {
    firstRender = false;
    setTimeout(() => { try { localStorage.setItem(LAST_SEEN_KEY, String(Date.now() / 1000)); } catch (e) {} }, 15000);
  }
}

function fitLists() {
  document.querySelectorAll(".fit").forEach(el => {
    while (el.children.length > 1 && el.scrollHeight > el.clientHeight + 1) el.lastElementChild.remove();
  });
}
addEventListener("resize", () => { if (D) { render(); } });

function bind() {
  document.getElementById("cerca").onsubmit = e => {
    e.preventDefault();
    const q = document.getElementById("q").value.trim();
    if (!q) return;
    const hit = allApps().filter(a => a.nome.toLowerCase().startsWith(q.toLowerCase()));
    location.href = hit.length === 1 ? hit[0].url : "https://www.google.com/search?q=" + encodeURIComponent(q);
  };
  document.querySelectorAll("[data-wake]").forEach(b => {
    b.onclick = async () => {
      const label = b.querySelector("[data-wl]");
      if (!b.classList.contains("ask")) {
        b.classList.add("ask"); label.textContent = "Tocca di nuovo per confermare";
        setTimeout(() => { if (b.classList.contains("ask")) { b.classList.remove("ask"); label.textContent = "Spento · tocca per accendere"; } }, 4000);
        return;
      }
      b.classList.remove("ask");
      try {
        const r = await fetch("/api/accendi", { method: "POST", headers: { "X-Hommet": "1", "Content-Type": "application/json" }, body: JSON.stringify({ id: b.dataset.wake }) });
        if (!r.ok) throw new Error();
        b.classList.add("sent"); label.textContent = "Accensione inviata, attendi…";
      } catch (e) { label.textContent = "Invio non riuscito"; }
    };
  });
}

function showLogin(err) {
  if (document.getElementById("login")) { if (err) document.getElementById("lerr").textContent = err; return; }
  document.getElementById("app").innerHTML = `<form id="login" class="card login"><div class="brand">Hommet</div>
    <label class="t2" for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" autofocus>
    <button class="btn light" type="submit">Entra</button><div class="t2" id="lerr">${err || ""}</div></form>`;
  document.getElementById("login").addEventListener("submit", async e => {
    e.preventDefault();
    const r = await fetch("/api/login", { method: "POST", headers: { "X-Hommet": "1", "Content-Type": "application/json" }, body: JSON.stringify({ password: document.getElementById("pw").value }) });
    if (r.ok) { document.getElementById("app").innerHTML = ""; load(); } else showLogin("Password sbagliata");
  });
}

async function load() {
  try {
    const r = await fetch("/api/dati", { cache: "no-store" });
    if (r.status === 401) return showLogin();
    D = await r.json();
    const keepSent = [...document.querySelectorAll(".power.sent")].map(b => b.dataset.wake);
    render();
    keepSent.forEach(id => { const b = document.querySelector(`[data-wake="${id}"]`); if (b) { b.classList.add("sent"); b.querySelector("[data-wl]").textContent = "Accensione inviata, attendi…"; } });
  } catch (e) {
    if (!D) document.getElementById("app").innerHTML = '<div class="loading">Non riesco a contattare il server di Hommet. Riprovo…</div>';
  }
}

document.addEventListener("keydown", e => {
  if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); document.getElementById("q").focus(); }
});
document.querySelectorAll("#tab a").forEach(a => {
  a.onclick = () => {
    document.querySelectorAll("#tab a").forEach(x => x.classList.toggle("sel", x === a));
    const el = document.getElementById(a.dataset.go);
    if (a.dataset.go === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 20, behavior: "smooth" });
  };
});
let lastWidth = innerWidth;
addEventListener("resize", () => { if ((innerWidth < 900) !== (lastWidth < 900) && D) render(); lastWidth = innerWidth; });
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });

load();
setInterval(load, 30000);
setInterval(() => { const c = document.getElementById("clock"); if (c && D) { const n = new Date(); c.textContent = `${GIORNI[n.getDay()]} ${n.getDate()} ${MESI_L[n.getMonth()]} · ${hhmm(n)}`; } }, 20000);

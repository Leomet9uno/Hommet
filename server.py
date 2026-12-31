#!/usr/bin/env python3
"""Hommet - a beautiful, lightweight homescreen for your home lab.

Python standard library only: nothing to install.
Reads config/settings.json and config/secrets.json (written by the setup page),
collects data from your services in background threads and serves the page
plus a small JSON API (/api/dati, /api/config, ...).

Note for contributors: internal names and comments are partly in Italian
(the project started as a personal Italian homescreen). Config files and the
UI are fully English/Italian; see KEYS_IT_EN for the key mapping.
"""
import base64
import calendar
import email.utils
import hashlib
import hmac
import html
import ipaddress
import json
import os
import re
import signal
import socket
import ssl
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from zoneinfo import ZoneInfo

BASE = os.path.dirname(os.path.abspath(__file__))
CFG_DIR = os.environ.get("CONFIG_DIR", os.path.join(BASE, "config"))
DATA_DIR = os.environ.get("DATA_DIR", os.path.join(BASE, "data"))
STATIC_DIR = os.path.join(BASE, "static")
PORT = int(os.environ.get("PORT", "8080"))
STATE_FILE = os.path.join(DATA_DIR, "stato.json")
LAYOUT_FILE = os.path.join(DATA_DIR, "disposizione.json")
WIDGET_IDS = {"adg", "svc", "nas", "dev", "bak", "act", "cal", "doc", "rss", "pve", "ha"}
THEMES = ("classic", "journal", "breath", "control")
CUSTOM_ID = re.compile(r"c\d{1,3}")  # widget fai da te / custom widgets: c1, c2, ...


def log(*a):
    print(time.strftime("%Y-%m-%d %H:%M:%S"), *a, flush=True)


def load_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default
    except Exception as e:  # file scritto male: lo diciamo chiaramente nei log
        log(f"ERRORE nel file {os.path.basename(path)}: {e}")
        return default


# --- configuration files: config/settings.json + config/secrets.json (English keys).
# Internally the code still uses the original Italian key names; the two maps below
# translate at load/save time, so old impostazioni.json/segreti.json files keep working.
KEYS_IT_EN = {
    "nome": "name", "persona": "person", "app": "apps", "gruppo": "group", "icona": "icon",
    "pagina": "status_page", "utente_segreto": "username_secret", "password_segreta": "password_secret",
    "riavvio_automatico": "auto_restart", "attivo": "enabled", "minuti": "minutes",
    "url_pubblico": "public_url", "calendario": "calendar", "giorni": "days", "rss_titolo": "news_title",
    "rss": "feeds", "rete": "network", "dispositivi": "devices", "descr": "description",
    "questo": "this_server", "salute": "health_agent", "totale_gb": "total_gb", "lingua": "language",
    "colore": "color", "password_pagina": "page_password", "truenas_chiave_api": "truenas_api_key",
    "calendari_ical": "ical_calendars",
    # 0.4: widget fai da te / custom widgets
    "campi": "fields", "etichetta": "label", "percorso": "path", "unita": "unit",
    "token_segreto": "token_secret", "intestazione": "header",
    # 0.5
    "fuso_orario": "timezone", "secondi_controllo": "check_seconds", "controlla_aggiornamenti": "check_updates",
    # 0.7: spegnimento via SSH / shutdown over SSH
    "ssh_utente": "ssh_user", "comando_spegni": "shutdown_command",
    # 0.8: temi / themes
    "tema": "theme",  # valori / values: "classic", "journal", "breath", "control"
}
KEYS_EN_IT = {v: k for k, v in KEYS_IT_EN.items()}


def _remap(obj, table):
    if isinstance(obj, dict):
        return {table.get(k, k): _remap(v, table) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_remap(v, table) for v in obj]
    return obj


def _load_config(new_name, old_name):
    new_path, old_path = os.path.join(CFG_DIR, new_name), os.path.join(CFG_DIR, old_name)
    if os.path.exists(new_path):
        return _remap(load_json(new_path, {}), KEYS_EN_IT)
    return load_json(old_path, {})  # Italian file from Hommet 0.1/0.2: already internal


def _tidy_config(cfg):
    """Campi lasciati vuoti nelle impostazioni: un nome c'è sempre, così pagina e raccolta dati non si fermano.
    Fields left empty in the settings: there is always a name, so the page and the collectors never stop."""
    host = lambda u: urllib.parse.urlparse(str(u or "")).hostname or "?"
    for g in cfg.get("app") or []:
        g["app"] = g.get("app") or []
        for a in g["app"]:
            a["nome"] = a.get("nome") or host(a.get("url"))
    for d in cfg.get("dispositivi") or []:
        d["nome"] = d.get("nome") or d.get("ip") or "?"
    for f in cfg.get("rss") or []:
        f["nome"] = f.get("nome") or host(f.get("url"))
    return cfg


CFG = _tidy_config(_load_config("settings.json", "impostazioni.json"))
SEC = _load_config("secrets.json", "segreti.json")


LANG = "it" if str(CFG.get("lingua", "en")).lower().startswith("it") else "en"


_TL = threading.local()  # lingua della singola richiesta (es. pulsante "Prova" al primo avvio)


def L(it, en):
    """Testo nella lingua scelta / text in the chosen language."""
    return en if getattr(_TL, "lang", LANG) == "en" else it


def cfg_int(section, key, default):
    """Numero dalle impostazioni; vuoto o sbagliato = valore normale / empty or wrong = default."""
    try:
        return int(CFG.get(section, {}).get(key) or default)
    except (TypeError, ValueError):
        return default


def secret(key):
    v = SEC.get(key)
    if not v or (isinstance(v, str) and v.startswith(("INSERISCI", "PASTE_HERE"))):
        return None
    return v


# ---------------------------------------------------------------- ora italiana
def _pick_tz():
    """Fuso orario: impostazioni → variabile TZ → Europe/Rome (italiano) o UTC.
    Time zone: settings → TZ variable → Europe/Rome (Italian) or UTC."""
    name = str(CFG.get("fuso_orario") or os.environ.get("TZ") or ("Europe/Rome" if LANG == "it" else "UTC")).strip()
    try:
        return name, ZoneInfo(name)
    except Exception:
        log(f"fuso orario sconosciuto / unknown time zone: {name!r} → UTC")
        return "UTC", timezone.utc


TZ_NAME, TZ = _pick_tz()


def utc_to_rome(u):
    """UTC → ora locale del fuso scelto (naive). Il nome è storico / historical name: local time, not only Rome."""
    if u.tzinfo is None:
        u = u.replace(tzinfo=timezone.utc)
    return u.astimezone(TZ).replace(tzinfo=None)


def rome_to_utc(local):
    return local.replace(tzinfo=TZ).astimezone(timezone.utc).replace(tzinfo=None)


def now_utc():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def now_rome():
    return utc_to_rome(now_utc())


def ts_to_rome_iso(ts):
    return utc_to_rome(datetime.fromtimestamp(ts, timezone.utc)).isoformat(timespec="seconds")


# ---------------------------------------------------------------------- HTTP
_CTX = ssl.create_default_context()
_CTX.check_hostname = False
_CTX.verify_mode = ssl.CERT_NONE  # certificati auto-firmati della rete di casa (es. TrueNAS)
_CTX_WEB = ssl.create_default_context()  # servizi su internet (GitHub, Telegram, Hetzner): certificato verificato


VERSION = "0.12.0"


def http_get(url, headers=None, timeout=8, as_json=True, auth=None, data=None, method=None, verify=False):
    h = {"User-Agent": f"Hommet/{VERSION}", "Accept": "*/*"}
    if headers:
        h.update(headers)
    if auth:
        h["Authorization"] = "Basic " + base64.b64encode(f"{auth[0]}:{auth[1]}".encode()).decode()
    if data is not None and not isinstance(data, bytes):
        data = json.dumps(data).encode()
        h.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, headers=h, data=data, method=method)
    with urllib.request.urlopen(req, timeout=timeout, context=_CTX_WEB if verify else _CTX) as r:
        body = r.read()
    return json.loads(body) if as_json else body


def short_err(e):
    if isinstance(e, urllib.error.HTTPError):
        if e.code in (401, 403):
            return L(f"accesso negato ({e.code}): controlla la chiave o la password",
                     f"access denied ({e.code}): check the key or password")
        return L(f"errore HTTP {e.code}", f"HTTP error {e.code}")
    if isinstance(e, urllib.error.URLError):
        r = getattr(e, "reason", e)
        if isinstance(r, socket.timeout) or "timed out" in str(r):
            return L("non risponde (timeout)", "not responding (timeout)")
        return L(f"non raggiungibile ({r})", f"unreachable ({r})")
    if isinstance(e, (socket.timeout, TimeoutError)):
        return L("non risponde (timeout)", "not responding (timeout)")
    return str(e)[:160]


# --------------------------------------------------------------------- stato
LOCK = threading.Lock()
SOURCES = {}  # nome -> {"ok", "data", "err", "at"}
P = load_json(STATE_FILE, {})
P.setdefault("storia", {})      # monitor -> {"YYYY-MM-DDTHH": 0/1/2}
P.setdefault("eventi", [])      # [{"t": ts, "testo", "tipo"}]
P.setdefault("ultimo", {})      # monitor -> stato
P.setdefault("giu_da", {})      # monitor -> ts
P.setdefault("backup_visti", {})  # id attività -> ts fine
P.setdefault("backup_storia", {})  # id attività -> [{"t", "ok"}]
P.setdefault("spazio", {})      # "nas"/"hetzner" -> {"nome", "giorni": [["YYYY-MM-DD", usato, totale]]}
for _e in P["eventi"]:
    if "testo" in _e:
        _e["testo"] = _e["testo"].replace("Backup Backup ", "Backup ")
_dirty = False


def set_source(name, data=None, err=None):
    """"at" è l'ora degli ultimi dati buoni / "at" is the time of the last good data."""
    with LOCK:
        prev = SOURCES.get(name, {})
        if err is None:
            SOURCES[name] = {"ok": True, "data": data, "err": None, "at": time.time()}
        else:
            # senza dati nuovi teniamo gli ultimi buoni, segnando l'errore
            keep = data is None and prev.get("data") is not None
            SOURCES[name] = {"ok": False, "data": prev["data"] if keep else data, "err": err,
                             "at": prev["at"] if keep else time.time()}
            if err != prev.get("err"):  # una riga per guasto, non una al minuto / one line per outage, not one a minute
                log(f"[{name}] {err}")


def _dedupe_events():
    seen, out = set(), []
    for e in sorted(P["eventi"], key=lambda e: -e["t"]):
        k = (e.get("k"), e.get("n"), e.get("testo"), round(e["t"] / 60))
        if k not in seen:
            seen.add(k)
            out.append(e)
    P["eventi"] = out[:40]


def add_event(k, n, tipo="info", t=None):
    """Evento con chiave + nome: la pagina lo scrive nella lingua scelta."""
    global _dirty
    with LOCK:
        P["eventi"].insert(0, {"t": t or time.time(), "k": k, "n": n, "tipo": tipo})
        _dedupe_events()
        _dirty = True


def save_state(force=False):
    global _dirty
    with LOCK:
        if not (_dirty or force):
            return
        tmp = STATE_FILE + ".tmp"
        os.makedirs(DATA_DIR, exist_ok=True)
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(P, f)
        os.replace(tmp, STATE_FILE)
        _dirty = False


# ------------------------------------------------- previsioni sullo spazio / space forecast
SPACE_KEEP = 400      # giorni di misure salvati (una al giorno) / days of measurements kept (one a day)
SPACE_WINDOW = 90     # giorni usati per il ritmo / days used for the pace
SPACE_MIN = 7         # giorni di misure prima di dire qualcosa / days of measurements before saying anything
SPACE_SURE = 30       # sotto questi giorni è una "prima stima" / below this it is an "early estimate"


def space_forecast(days, used, total):
    """Fra quanti giorni si riempie, al ritmo degli ultimi mesi.
    Il ritmo è la mediana delle pendenze (Theil-Sen): una copia grossa o una pulizia isolata non lo stravolge.
    In how many days it fills up. The pace is the median of the slopes: a single big copy or cleanup barely moves it."""
    pts = [(date.fromisoformat(d).toordinal(), u) for d, u, _ in days]
    pts = [x for x in pts if x[0] > pts[-1][0] - SPACE_WINDOW]
    span = pts[-1][0] - pts[0][0]
    if span < SPACE_MIN or len(pts) < 5:
        return {"stato": "misuro", "mancano": max(1, SPACE_MIN - span, 5 - len(pts))}
    slopes = sorted((b[1] - a[1]) / (b[0] - a[0]) for i, a in enumerate(pts) for b in pts[i + 1:])
    n = len(slopes)
    pace = slopes[n // 2] if n % 2 else (slopes[n // 2 - 1] + slopes[n // 2]) / 2
    out = {"stato": "stabile", "al_giorno": round(pace), "prima_stima": span < SPACE_SURE}
    left = max(0, total - used)
    if pace > 0 and left / pace <= 3650:  # oltre 10 anni non ha senso dirlo / beyond 10 years it means nothing
        out.update(stato="cresce", giorni=round(left / pace))
    return out


def record_space(kind, name, used, total):
    """Salva la misura di oggi e ritorna la previsione / stores today's measurement and returns the forecast."""
    global _dirty
    if not used or not total:
        return None
    today = now_rome().date().isoformat()
    with LOCK:
        sp = P["spazio"].get(kind)
        if not sp or sp.get("nome") != name:  # altro pool o altro Storage Box: si riparte / different pool or box: start over
            sp = P["spazio"][kind] = {"nome": name, "giorni": []}
        days = sp["giorni"]
        if days and days[-1][0] >= today:
            days[-1] = [days[-1][0], used, total]
        else:
            days.append([today, used, total])
            del days[:-SPACE_KEEP]
        _dirty = True
        days = list(days)
    return space_forecast(days, used, total)


# ------------------------------------------------------------- Uptime Kuma
SEVERITY = {0: 3, 2: 2, 3: 1, 1: 0}  # più alto = peggio


def _parse_kuma_time(s):
    try:
        s = s.replace("T", " ").replace("Z", "")
        return datetime.strptime(s[:19], "%Y-%m-%d %H:%M:%S")  # UTC
    except Exception:
        return None


def _bucket_key(rome_dt):
    return rome_dt.strftime("%Y-%m-%dT%H")


def collect_kuma():
    global _dirty
    c = CFG.get("uptime_kuma", {})
    url, slug = c.get("url", "").rstrip("/"), c.get("pagina") or "home"
    page = http_get(f"{url}/api/status-page/{slug}")
    hb = http_get(f"{url}/api/status-page/heartbeat/{slug}")
    beats_all = hb.get("heartbeatList", {})
    uptime = hb.get("uptimeList", {})
    monitors = []
    for g in page.get("publicGroupList", []):
        for m in g.get("monitorList", []):
            monitors.append(m)
    out = []
    now = time.time()
    with LOCK:
        for m in monitors:
            mid, name = str(m["id"]), m["name"]
            beats = beats_all.get(mid) or beats_all.get(int(mid)) or []
            hist = P["storia"].setdefault(name, {})
            for b in beats:
                t = _parse_kuma_time(b.get("time", ""))
                if t is None:
                    continue
                k = _bucket_key(utc_to_rome(t))
                st = b.get("status", 1)
                if k not in hist or SEVERITY.get(st, 0) > SEVERITY.get(hist[k], 0):
                    hist[k] = st
            status = beats[-1].get("status", 1) if beats else None
            if status is not None:
                k = _bucket_key(now_rome())
                if k not in hist or SEVERITY.get(status, 0) > SEVERITY.get(hist[k], 0):
                    hist[k] = status
            prev = P["ultimo"].get(name)
            if status == 0 and prev != 0:
                since = now
                for b in reversed(beats):  # inizio della serie di "giù"
                    if b.get("status") != 0:
                        break
                    t = _parse_kuma_time(b.get("time", ""))
                    if t:
                        since = t.replace(tzinfo=timezone.utc).timestamp()
                P["giu_da"][name] = since
                P["eventi"].insert(0, {"t": since, "k": "down", "n": name, "tipo": "errore"})
            elif status == 1 and name in P["giu_da"]:  # anche dopo "in attesa" o manutenzione / also after pending or maintenance
                P["giu_da"].pop(name, None)
                P["eventi"].insert(0, {"t": now, "k": "up", "n": name, "tipo": "ok"})
            if status is not None:
                P["ultimo"][name] = status
            # tieni 48 ore di storia
            limit = _bucket_key(now_rome() - timedelta(hours=48))
            for k in [k for k in hist if k < limit]:
                del hist[k]
            out.append({
                "nome": name,
                "stato": status,
                "uptime24": uptime.get(f"{mid}_24"),
                "giu_da": P["giu_da"].get(name) if status == 0 else None,
                "ultimo_msg": (beats[-1].get("msg") or "")[:120] if beats else "",
            })
        _dedupe_events()
        _dirty = True
    set_source("kuma", {"monitor": out})


def kuma_strips(hours):
    """Per ogni monitor: lista di stati, dal più vecchio all'ora attuale."""
    now = now_rome()
    keys = [_bucket_key(now - timedelta(hours=h)) for h in range(hours - 1, -1, -1)]
    with LOCK:
        return {name: [hist.get(k) for k in keys] for name, hist in P["storia"].items()}


# ------------------------------------------------------------------ AdGuard
def collect_adguard():
    out = []
    for inst in CFG.get("adguard", []):
        url = inst["url"].rstrip("/")
        cred = (secret(inst.get("utente_segreto", "")) or "", secret(inst.get("password_segreta", "")) or "")
        try:
            s = http_get(f"{url}/control/stats", auth=cred)
            hourly_q = s.get("dns_queries", []) if s.get("time_units") == "hours" else []
            hourly_b = s.get("blocked_filtering", []) if s.get("time_units") == "hours" else []
            out.append({
                "nome": inst["nome"], "ok": True,
                "richieste": s.get("num_dns_queries", 0),
                "bloccate": s.get("num_blocked_filtering", 0) + s.get("num_replaced_safebrowsing", 0)
                + s.get("num_replaced_parental", 0),
                "latenza_ms": round((s.get("avg_processing_time") or 0) * 1000, 1),
                "ore_richieste": hourly_q[-24:], "ore_bloccate": hourly_b[-24:],
                "top_bloccati": [[k, v] for d in (s.get("top_blocked_domains") or []) for k, v in d.items()][:10],
            })
        except Exception as e:
            out.append({"nome": inst["nome"], "ok": False, "err": short_err(e)})
    if out and not any(i["ok"] for i in out):
        set_source("adguard", {"istanze": out}, err=L("nessun AdGuard raggiungibile", "no AdGuard reachable"))
    else:
        set_source("adguard", {"istanze": out})


# ------------------------------------------------------------------ TrueNAS
def _tn_date(v):
    if isinstance(v, dict) and "$date" in v:
        return v["$date"] / 1000
    if isinstance(v, (int, float)):
        return v / 1000 if v > 1e11 else v
    return None


class TrueNASError(Exception):
    pass


class TrueNASWS:
    """Client minimo JSON-RPC 2.0 su WebSocket (l'API ufficiale di TrueNAS 25.x)."""

    def __init__(self, url, key, timeout=12):
        u = urllib.parse.urlparse(url)
        self.host, self.tls = u.hostname, u.scheme == "https"
        self.port = u.port or (443 if self.tls else 80)
        self.key, self.timeout, self.n, self.sock = key, timeout, 0, None

    def __enter__(self):
        try:
            return self._open()
        except BaseException:
            if self.sock:
                self.sock.close()
            raise

    def _open(self):
        raw = socket.create_connection((self.host, self.port), timeout=self.timeout)
        self.sock = _CTX.wrap_socket(raw, server_hostname=self.host) if self.tls else raw
        k = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((f"GET /api/current HTTP/1.1\r\nHost: {self.host}:{self.port}\r\n"
                           f"Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {k}\r\n"
                           "Sec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while not head.endswith(b"\r\n\r\n"):
            c = self.sock.recv(1)
            if not c:
                raise TrueNASError("connessione chiusa")
            head += c
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise TrueNASError("websocket rifiutato: " + head.split(b"\r\n", 1)[0].decode(errors="replace"))
        if self.call("auth.login_with_api_key", [self.key]) is not True:
            raise TrueNASError(L("chiave API di TrueNAS rifiutata", "TrueNAS API key rejected"))
        return self

    def __exit__(self, *a):
        try:
            self._send_frame(b"", 8)
            self.sock.close()
        except Exception:
            pass

    def _recvn(self, n):
        b = b""
        while len(b) < n:
            c = self.sock.recv(n - len(b))
            if not c:
                raise TrueNASError("connessione chiusa")
            b += c
        return b

    def _send_frame(self, data, op=1):
        hdr = bytes([0x80 | op])
        n = len(data)
        if n < 126:
            hdr += bytes([0x80 | n])
        elif n < 65536:
            hdr += bytes([0x80 | 126]) + n.to_bytes(2, "big")
        else:
            hdr += bytes([0x80 | 127]) + n.to_bytes(8, "big")
        mask = os.urandom(4)
        self.sock.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _recv_msg(self):
        buf = b""
        while True:
            b0, b1 = self._recvn(2)
            op, n = b0 & 0x0F, b1 & 0x7F
            if n == 126:
                n = int.from_bytes(self._recvn(2), "big")
            elif n == 127:
                n = int.from_bytes(self._recvn(8), "big")
            data = self._recvn(n)
            if op == 9:
                self._send_frame(data, 10)
                continue
            if op == 8:
                raise TrueNASError("connessione chiusa da TrueNAS")
            if op in (0, 1, 2):
                buf += data
                if b0 & 0x80:
                    return json.loads(buf)

    def call(self, method, params=None):
        self.n += 1
        mid = self.n
        self._send_frame(json.dumps({"jsonrpc": "2.0", "id": mid, "method": method, "params": params or []}).encode())
        while True:
            m = self._recv_msg()
            if m.get("id") != mid:
                continue
            if "error" in m:
                e = m["error"]
                reason = ((e.get("data") or {}).get("reason") or e.get("message") or str(e))
                raise TrueNASError(f"{method}: {reason}"[:200])
            return m.get("result")


def tn_key():
    key = secret("truenas_chiave_api")
    if not key:
        raise RuntimeError(L("manca la chiave API di TrueNAS", "TrueNAS API key missing"))
    return key


_ALERTS = [  # (classe TrueNAS o testo inglese, italiano, english short), "update" = solo avviso
    (r"HasUpdate|system update is available", "Aggiornamento di TrueNAS disponibile", "TrueNAS update available", True),
    (r"AppUpdate|ChartReleaseUpdate|update is available for .*app|Update available for", "Aggiornamento disponibile per un'app", "App update available", True),
    (r"ScrubPaused", "Controllo dei dischi (scrub) in pausa", "Disk scrub paused", False),
    (r"ScrubStarted|scrub of pool .* started", "Controllo dei dischi (scrub) in corso", "Disk scrub running", False),
    (r"ZpoolCapacity|is over \d+% full|capacity", "Il pool si sta riempiendo", "Pool is filling up", False),
    (r"CloudSyncTaskFailed|Cloud Sync task .* failed", "Un backup in cloud non è riuscito", "A cloud backup failed", False),
    (r"VolumeStatus|is DEGRADED|pool .* state is", "Il pool ha un problema", "Pool has a problem", False),
    (r"SMART|smartd", "Un disco segnala un problema (SMART)", "A disk reports a problem (SMART)", False),
    (r"\bNTP", "Orologio del NAS non sincronizzato", "NAS clock not in sync", False),
    (r"SSL|certificate", "Certificato in scadenza", "Certificate expiring", False),
    (r"deprecated REST API|RESTAPIUsage|ApiDeprecat", "Qualcosa usa ancora la vecchia API REST di TrueNAS",
     "Something still uses the old TrueNAS REST API", True),
]


def tn_alert(a):
    """Allarme TrueNAS in parole semplici; lieve = solo informativo (es. aggiornamenti)."""
    orig = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", a.get("formatted") or a.get("text") or "")).strip()
    if len(orig) > 160:  # taglia a fine parola / cut at a word boundary
        orig = orig[:160].rsplit(" ", 1)[0].rstrip(".,;:") + "…"
    key = f"{a.get('klass', '')} {orig}"
    hit = next((x for x in _ALERTS if re.search(x[0], key, re.I)), None)
    testo = L(hit[1], hit[2]) if hit else orig
    lvl = (a.get("level") or "").upper()
    lieve = lvl in ("INFO", "NOTICE") or bool(hit and hit[3])
    return {"livello": lvl, "testo": testo, "originale": orig, "lieve": lieve, "aggiornamento": bool(hit and hit[3] and "update" in hit[2].lower())}


def collect_truenas():
    try:
        _collect_truenas()
    except Exception as e:  # i backup arrivano da qui: anche il loro riquadro deve dirlo / backups come from here too
        set_source("backup", err=short_err(e))
        raise


def _collect_truenas():
    global _dirty
    c = CFG.get("truenas", {})
    url = c.get("url", "").rstrip("/")
    key = tn_key()
    pool_name = c.get("pool", "")
    apps = {}
    try:  # API nuova (WebSocket); quella REST verrà tolta in TrueNAS 26
        with TrueNASWS(url, key) as tn:
            info = tn.call("system.info")
            pools = tn.call("pool.query")
            alerts = tn.call("alert.list")
            pool_name = pool_name or (pools[0]["name"] if pools else "")
            try:
                ds = tn.call("pool.dataset.get_instance", [pool_name])
            except Exception:
                ds = None
            tasks = tn.call("cloudsync.query")
            try:
                apps = {a["name"]: a.get("state") for a in tn.call("app.query", [[], {"select": ["name", "state"]}])}
            except Exception:
                apps = {}
        api = "websocket"
    except TrueNASError as e:
        if "rifiutata" in str(e) or "rejected" in str(e):
            raise
        log(f"[truenas] websocket non disponibile ({e}), uso l'API REST")
        h = {"Authorization": f"Bearer {key}"}
        info = http_get(f"{url}/api/v2.0/system/info", headers=h)
        pools = http_get(f"{url}/api/v2.0/pool", headers=h)
        alerts = http_get(f"{url}/api/v2.0/alert/list", headers=h)
        pool_name = pool_name or (pools[0]["name"] if pools else "")
        try:
            ds = http_get(f"{url}/api/v2.0/pool/dataset/id/{urllib.parse.quote(pool_name, safe='')}", headers=h)
        except Exception:
            ds = None
        tasks = http_get(f"{url}/api/v2.0/cloudsync", headers=h)
        api = "rest"
    pool = next((p for p in pools if p.get("name") == pool_name), pools[0] if pools else {})
    size, alloc = pool.get("size"), pool.get("allocated")
    if ds:  # spazio utilizzabile del dataset (senza parità)
        try:
            used, avail = ds["used"]["parsed"], ds["available"]["parsed"]
            size, alloc = used + avail, used
        except Exception:
            pass
    active = [a for a in alerts if not a.get("dismissed")]
    data = {
        "nome": pool_name,
        "stato_pool": pool.get("status"),
        "sano": pool.get("healthy"),
        "totale": size, "usato": alloc,
        "acceso_da": info.get("uptime_seconds"),
        "carico": (info.get("loadavg") or [None])[0],
        "versione": info.get("version"),
        "allarmi": [tn_alert(a) for a in active],
        "app": apps,
        "api": api,
        "previsione": record_space("nas", pool_name, alloc, size),
    }
    set_source("truenas", data)

    # attività di backup in cloud
    out = []
    with LOCK:
        for t in tasks:
            job = t.get("job") or {}
            fin, ini = _tn_date(job.get("time_finished")), _tn_date(job.get("time_started"))
            state = job.get("state")
            tid = str(t.get("id"))
            if fin and state in ("SUCCESS", "FAILED", "ABORTED"):
                seen = P["backup_visti"].get(tid)
                if seen != fin:
                    P["backup_visti"][tid] = fin
                    hs = P["backup_storia"].setdefault(tid, [])
                    hs.append({"t": fin, "ok": state == "SUCCESS"})
                    del hs[:-14]
                    if time.time() - fin < 36 * 3600:  # al primo avvio solo quelli recenti
                        ok = state == "SUCCESS"
                        P["eventi"].append({"t": fin, "tipo": "ok" if ok else "errore",
                                            "k": "bak_ok" if ok else "bak_ko", "n": t.get("description") or tid})
                        _dirty = True
            out.append({
                "nome": t.get("description") or L(f"Attività {tid}", f"Task {tid}"),
                "storia": list(P["backup_storia"].get(tid, [])),
                "attiva": t.get("enabled", True),
                "stato": state,
                "inizio": ini, "fine": fin,
                "durata_s": (fin - ini) if fin and ini else None,
                "orario": (t.get("schedule") or {}).get("hour"),
                "minuto": (t.get("schedule") or {}).get("minute"),
            })
        _dedupe_events()
    set_source("backup", {"attivita": out})


# ------------------------------------------------------------------ Scrutiny
def collect_scrutiny():
    url = CFG.get("scrutiny", {}).get("url", "").rstrip("/")
    s = http_get(f"{url}/api/summary")
    summ = (s.get("data") or {}).get("summary") or {}
    temps, ok, bad, dischi = [], 0, 0, []
    for d in summ.values():
        dev = d.get("device") or {}
        if dev.get("archived"):
            continue
        st = dev.get("device_status", 0)
        if st == 0:
            ok += 1
        else:
            bad += 1
        t = (d.get("smart") or {}).get("temp")
        if t:
            temps.append(t)
        dischi.append({"nome": dev.get("device_name") or dev.get("wwn", "?"), "modello": dev.get("model_name", ""),
                       "temp": t, "stato": st})
    dischi.sort(key=lambda x: x["nome"])
    set_source("scrutiny", {"sani": ok, "guasti": bad, "temp_max": max(temps) if temps else None,
                            "temp_media": round(sum(temps) / len(temps)) if temps else None, "dischi": dischi})


# ----------------------------------------------------------------- Paperless
_TAGS = {"at": 0, "map": {}}


def collect_paperless():
    c = CFG.get("paperless", {})
    url = c.get("url", "").rstrip("/")
    tok = secret("paperless_token")
    if not tok:
        raise RuntimeError(L("manca il token di Paperless", "Paperless token missing"))
    h = {"Authorization": f"Token {tok}", "Accept": "application/json"}
    if time.time() - _TAGS["at"] > 3600:
        tags = http_get(f"{url}/api/tags/?page_size=500", headers=h)
        _TAGS["map"] = {t["id"]: {"nome": t["name"], "colore": t.get("color") or "#8C857A"}
                        for t in tags.get("results", [])}
        _TAGS["at"] = time.time()
    docs = http_get(f"{url}/api/documents/?ordering=-added&page_size=10", headers=h)
    pub = (c.get("url_pubblico") or url).rstrip("/")
    out = []
    for d in docs.get("results", []):
        tag = next((_TAGS["map"][t] for t in d.get("tags", []) if t in _TAGS["map"]
                    and not _TAGS["map"][t]["nome"].lower().startswith(("paperless-gpt", "inbox"))), None)
        out.append({"titolo": d.get("title"), "data": d.get("added") or d.get("created"),
                    "tag": tag, "link": f"{pub}/documents/{d.get('id')}/details"})
    set_source("paperless", {"totale": docs.get("count"), "documenti": out})


# -------------------------------------------------------------- Calendario
def _ics_unfold(text):
    lines = []
    for raw in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if raw.startswith((" ", "\t")) and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    return lines


def _ics_unescape(s):
    return s.replace("\\n", " ").replace("\\N", " ").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\")


def _ics_dt(value, params):
    """Restituisce (datetime locale naive nel fuso scelto, tutto_il_giorno)."""
    v = value.strip()
    if params.get("VALUE") == "DATE" or re.fullmatch(r"\d{8}", v):
        return datetime.strptime(v[:8], "%Y%m%d"), True
    if v.endswith("Z"):
        return utc_to_rome(datetime.strptime(v[:15], "%Y%m%dT%H%M%S")), False
    dt = datetime.strptime(v[:15], "%Y%m%dT%H%M%S")
    tzid = (params.get("TZID") or "").strip('"')
    if tzid and tzid != TZ_NAME:  # evento in un altro fuso / event in another time zone
        try:
            return dt.replace(tzinfo=ZoneInfo(tzid)).astimezone(TZ).replace(tzinfo=None), False
        except Exception:
            pass
    return dt, False


_WD = {"MO": 0, "TU": 1, "WE": 2, "TH": 3, "FR": 4, "SA": 5, "SU": 6}


def _add_months(d, n):
    m = d.month - 1 + n
    y, m = d.year + m // 12, m % 12 + 1
    last = calendar.monthrange(y, m)[1]
    return d.replace(year=y, month=m, day=min(d.day, last)), d.day <= last


def _nth_weekday(y, m, wd, n):
    days = [d for d in range(1, calendar.monthrange(y, m)[1] + 1) if date(y, m, d).weekday() == wd]
    try:
        return days[n - 1] if n > 0 else days[n]
    except IndexError:
        return None


def _expand(start, rrule, until_window):
    """Genera le date di inizio di un evento ricorrente (semplificato ma copre i casi comuni)."""
    r = dict(p.split("=", 1) for p in rrule.split(";") if "=" in p)
    freq = r.get("FREQ")
    interval = max(1, int(r.get("INTERVAL", "1")))
    count = int(r["COUNT"]) if "COUNT" in r else None
    until = None
    if "UNTIL" in r:
        try:
            until, _ = _ics_dt(r["UNTIL"], {})
        except Exception:
            pass
    end = min(until_window, until) if until else until_window
    byday = r.get("BYDAY", "")
    n = 0
    if freq == "WEEKLY":
        days = sorted(_WD[d[-2:]] for d in byday.split(",") if d[-2:] in _WD) or [start.weekday()]
        week0 = start - timedelta(days=start.weekday())
        w = 0
        while w < 5000:
            base = week0 + timedelta(weeks=w * interval)
            for wd in days:
                d = base + timedelta(days=wd)
                if d < start:
                    continue
                if d > end or (count and n >= count):
                    return
                n += 1
                yield d
            w += 1
    elif freq == "DAILY":
        d = start
        for _ in range(40000):
            if d > end or (count and n >= count):
                return
            n += 1
            yield d
            d += timedelta(days=interval)
    elif freq == "MONTHLY":
        m = re.fullmatch(r"([+-]?\d)?(MO|TU|WE|TH|FR|SA|SU)", byday) if byday else None
        for i in range(0, 1200):
            if m:
                y, mo = start.year + (start.month - 1 + i * interval) // 12, (start.month - 1 + i * interval) % 12 + 1
                day = _nth_weekday(y, mo, _WD[m.group(2)], int(m.group(1) or 1))
                if not day:
                    continue
                d = start.replace(year=y, month=mo, day=day)
                if d < start:
                    continue
            else:
                d, valid = _add_months(start, i * interval)
                if not valid:
                    continue
            if d > end or (count and n >= count):
                return
            n += 1
            yield d
    elif freq == "YEARLY":
        for i in range(0, 200):
            try:
                d = start.replace(year=start.year + i * interval)
            except ValueError:
                continue
            if d > end or (count and n >= count):
                return
            n += 1
            yield d
    else:
        yield start


def parse_ics(text, color, cal_name, win_start, win_end):
    events, moved = [], {}
    cur = None
    for line in _ics_unfold(text):
        if line == "BEGIN:VEVENT":
            cur = {"exdate": set()}
            continue
        if line == "END:VEVENT":
            if cur:
                events.append(cur)
            cur = None
            continue
        if cur is None or ":" not in line:
            continue
        head, value = line.split(":", 1)
        parts = head.split(";")
        key = parts[0].upper()
        params = dict(p.split("=", 1) for p in parts[1:] if "=" in p)
        try:
            if key in ("DTSTART", "DTEND", "RECURRENCE-ID"):
                cur[key] = _ics_dt(value, params)
            elif key == "EXDATE":
                for v in value.split(","):
                    cur["exdate"].add(_ics_dt(v, params)[0])
            elif key in ("SUMMARY", "RRULE", "UID", "STATUS", "LOCATION"):
                cur[key] = _ics_unescape(value)
        except Exception:
            continue
    for ev in events:
        if "RECURRENCE-ID" in ev:
            moved.setdefault(ev.get("UID"), set()).add(ev["RECURRENCE-ID"][0])
    out = []

    def push(ev, start, allday, dur):
        if ev.get("STATUS", "").upper() == "CANCELLED":
            return
        end = start + dur
        if allday:
            if end.date() <= win_start.date() and start.date() < win_start.date():
                return
        elif end < win_start:
            return
        if start > win_end:
            return
        out.append({"inizio": start.isoformat(timespec="minutes"), "tutto_il_giorno": allday,
                    "titolo": ev.get("SUMMARY") or L("(senza titolo)", "(no title)"), "luogo": ev.get("LOCATION", ""),
                    "colore": color, "calendario": cal_name})

    for ev in events:
        if "DTSTART" not in ev:
            continue
        start, allday = ev["DTSTART"]
        dur = (ev["DTEND"][0] - start) if "DTEND" in ev else timedelta(days=1 if allday else 0, hours=0 if allday else 1)
        if "RRULE" in ev and "RECURRENCE-ID" not in ev:
            skip = ev["exdate"] | moved.get(ev.get("UID"), set())  # le date spostate sono eventi a parte / moved dates are separate events
            for s in _expand(start, ev["RRULE"], win_end):
                if s not in skip:
                    push(ev, s, allday, dur)
        else:
            push(ev, start, allday, dur)
    return out


def calendars():
    """Calendari con un link vero / calendars with a real link."""
    return [c for c in SEC.get("calendari_ical") or []
            if c.get("url") and not str(c["url"]).startswith(("INSERISCI", "PASTE_HERE"))]


def fetch_ics(url):
    url = re.sub(r"^webcals?://", "https://", url.strip(), flags=re.I)  # Apple e Outlook danno link webcal://
    host = urllib.parse.urlparse(url).hostname or ""
    # il link è segreto: con i servizi noti controlliamo il certificato / the link is secret: check the certificate
    known = re.search(r"(^|\.)(google|icloud|outlook|office365|live)\.com$", host)
    return http_get(url, as_json=False, timeout=15, verify=bool(known)).decode("utf-8", "replace")


def collect_calendar():
    cals = calendars()
    if not cals:
        raise RuntimeError(L("nessun calendario: inserisci il link iCal segreto", "no calendar: add your secret iCal link"))
    days = cfg_int("calendario", "giorni", 10)
    now = now_rome()
    win_start, win_end = now - timedelta(hours=1), now + timedelta(days=days)
    out, errs, texts = [], [], []
    for c in cals:
        try:
            text = fetch_ics(c["url"])
            texts.append((text, c))
            out += parse_ics(text, c.get("colore", "#5B8CFF"), c.get("nome", ""), win_start, win_end)
        except Exception as e:
            errs.append(f"{c.get('nome', 'calendario')}: {short_err(e)}")
    out.sort(key=lambda e: (e["inizio"][:10], not e["tutto_il_giorno"], e["inizio"]))
    if errs and not out:
        raise RuntimeError("; ".join(errs))
    prossimo = None
    if not out:  # niente nei prossimi giorni: cerco il primo appuntamento nei 6 mesi dopo
        later = []
        for t, c in texts:
            try:
                later += parse_ics(t, c.get("colore", "#5B8CFF"), c.get("nome", ""), win_end, now + timedelta(days=183))
            except Exception:
                pass
        later.sort(key=lambda e: e["inizio"])
        prossimo = later[0] if later else None
    set_source("calendario", {"eventi": out[:12], "giorni": days, "prossimo": prossimo})


# ----------------------------------------------------------------------- RSS
_NS = {"atom": "http://www.w3.org/2005/Atom", "media": "http://search.yahoo.com/mrss/",
       "content": "http://purl.org/rss/1.0/modules/content/"}
_IMG = re.compile(r'<img[^>]+src=["\']([^"\']+)', re.I)


def _rss_date(s):
    if not s:
        return None
    try:
        return email.utils.parsedate_to_datetime(s).timestamp()
    except Exception:
        pass
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()
    except Exception:
        return None


def _text(el):
    return html.unescape("".join(el.itertext()).strip()) if el is not None else ""


def _web_link(u):
    """Solo indirizzi web: un feed non deve poter eseguire codice nella pagina / web addresses only."""
    u = (u or "").strip()
    return u if u.lower().startswith(("http://", "https://")) else ""


def parse_feed(xml_bytes, source):
    root = ET.fromstring(xml_bytes)
    items = []
    if root.tag.endswith("rss") or root.find("channel") is not None:
        for it in root.iter("item"):
            img = None
            for tag in ("media:content", "media:thumbnail"):
                m = it.find(tag, _NS)
                if m is not None and m.get("url"):
                    img = m.get("url")
                    break
            enc = it.find("enclosure")
            if not img and enc is not None and (enc.get("type") or "").startswith("image"):
                img = enc.get("url")
            if not img:
                desc = (it.findtext("description") or "") + (it.findtext("content:encoded", namespaces=_NS) or "")
                m = _IMG.search(desc)
                img = m.group(1) if m else None
            items.append({"titolo": _text(it.find("title")), "link": _web_link(it.findtext("link")),
                          "data": _rss_date(it.findtext("pubDate")), "immagine": img, "fonte": source})
    else:  # Atom
        for en in root.findall("atom:entry", _NS):
            link = en.find("atom:link[@rel='alternate']", _NS)
            if link is None:
                link = en.find("atom:link", _NS)
            body = (en.findtext("atom:summary", namespaces=_NS) or "") + (en.findtext("atom:content", namespaces=_NS) or "")
            m = _IMG.search(body)
            mc = en.find("media:content", _NS)
            if mc is None:
                mc = en.find("media:thumbnail", _NS)
            img = mc.get("url") if mc is not None else (m.group(1) if m else None)
            items.append({"titolo": _text(en.find("atom:title", _NS)),
                          "link": _web_link(link.get("href")) if link is not None else "",
                          "data": _rss_date(en.findtext("atom:published", namespaces=_NS)
                                            or en.findtext("atom:updated", namespaces=_NS)),
                          "immagine": img, "fonte": source})
    return items[:15]


def collect_rss():
    feeds = CFG.get("rss", [])
    allit, errs = [], []
    for f in feeds:
        try:
            allit += parse_feed(http_get(f["url"], as_json=False, timeout=15), f["nome"])
        except Exception as e:
            errs.append(f"{f['nome']}: {short_err(e)}")
    allit.sort(key=lambda i: -(i["data"] or 0))
    # alterna le fonti tra i primi articoli, per non avere 4 notizie dello stesso sito
    picked, seen = [], {}
    for it in allit:
        if seen.get(it["fonte"], 0) < 3:
            picked.append(it)
            seen[it["fonte"]] = seen.get(it["fonte"], 0) + 1
        if len(picked) >= 12:
            break
    if errs and not picked:
        raise RuntimeError("; ".join(errs))
    set_source("rss", {"articoli": picked, "fonti": [f["nome"] for f in feeds], "errori": errs})


# ----------------------------------------------------------------- hetzner
def collect_hetzner():
    tok = secret("hetzner_token")
    if not tok:
        set_source("hetzner", {"configurato": False})
        return
    r = http_get(CFG.get("hetzner", {}).get("api", "https://api.hetzner.com/v1").rstrip("/") + "/storage_boxes", headers={"Authorization": f"Bearer {tok}"}, timeout=12, verify=True)
    boxes = r.get("storage_boxes") or []
    if not boxes:
        raise RuntimeError(L("nessuno Storage Box trovato con questo token", "no Storage Box found with this token"))
    want = CFG.get("hetzner", {}).get("nome")
    b = next((x for x in boxes if want and x.get("name") == want), boxes[0])
    st = b.get("stats") or {}
    tot = (b.get("storage_box_type") or {}).get("size") or CFG.get("hetzner", {}).get("totale_gb", 1000) * 1e9
    set_source("hetzner", {"configurato": True, "nome": b.get("name"), "usato": st.get("size"),
                           "dati": st.get("size_data"), "snapshot": st.get("size_snapshots"), "totale": tot,
                           "previsione": record_space("hetzner", b.get("name"), st.get("size"), tot)})


# ------------------------------------------------------------------ Pi-hole
_PH_SID = {}  # (url, password) -> sid (Pi-hole v6 ha poche sessioni: le riusiamo / few sessions: reuse them)


def _ph_v6(url, pw, path, fresh=False):
    """Richiesta all'API di Pi-hole v6 con sessione riutilizzata."""
    key = (url, pw or "")
    sid = None if fresh else _PH_SID.get(key)
    if sid is None and (fresh or key not in _PH_SID):
        a = http_get(f"{url}/api/auth", data={"password": pw or ""}, timeout=8)
        sess = a.get("session") or {}
        if not sess.get("valid"):
            raise RuntimeError(L("password di Pi-hole rifiutata", "Pi-hole password rejected"))
        sid = sess.get("sid")
        _PH_SID[key] = sid
    try:
        return http_get(f"{url}{path}", headers={"X-FTL-SID": sid} if sid else None)
    except urllib.error.HTTPError as e:
        if e.code == 401 and not fresh:
            _PH_SID.pop(key, None)
            return _ph_v6(url, pw, path, fresh=True)
        raise


def _hours24(points):
    """[(ts, totale, bloccate)] -> due liste di 24 ore, l'ultima è l'ora attuale."""
    q, b, now = [0] * 24, [0] * 24, time.time()
    cur = int(now // 3600)
    for ts, tot, blk in points:
        i = 23 - (cur - int(ts // 3600))
        if 0 <= i < 24:
            q[i] += tot or 0
            b[i] += blk or 0
    return q, b


def pihole_stats(inst, pw):
    url = inst["url"].rstrip("/")
    try:  # Pi-hole v6
        s = _ph_v6(url, pw, "/api/stats/summary")
        qs = s.get("queries") or {}
        try:
            h = _ph_v6(url, pw, "/api/history").get("history") or []
            q, b = _hours24([(x.get("timestamp", 0), x.get("total"), x.get("blocked")) for x in h])
        except Exception:
            q, b = [], []
        try:
            top = _ph_v6(url, pw, "/api/stats/top_domains?blocked=true&count=10").get("domains") or []
            top = [[d.get("domain"), d.get("count", 0)] for d in top]
        except Exception:
            top = []
        return {"richieste": qs.get("total", 0), "bloccate": qs.get("blocked", 0), "ore_richieste": q,
                "ore_bloccate": b, "top_bloccati": top, "versione": 6}
    except urllib.error.HTTPError as e:
        if e.code not in (404, 405):
            raise
    # Pi-hole v5: la "password" è il token API (Impostazioni → API)
    base = f"{url}/admin/api.php"
    auth = f"&auth={urllib.parse.quote(pw or '')}"
    s = http_get(f"{base}?summaryRaw{auth}")
    if not isinstance(s, dict) or "dns_queries_today" not in s:
        raise RuntimeError(L("token API di Pi-hole rifiutato", "Pi-hole API token rejected"))
    q, b = [], []
    try:
        o = http_get(f"{base}?overTimeData10mins{auth}")
        dq, da = o.get("domains_over_time") or {}, o.get("ads_over_time") or {}
        q, b = _hours24([(int(t), v, da.get(t, 0)) for t, v in dq.items()])
    except Exception:
        pass
    top = []
    try:
        top = [[k, v] for k, v in (http_get(f"{base}?topItems=10{auth}").get("top_ads") or {}).items()]
    except Exception:
        pass
    return {"richieste": s.get("dns_queries_today", 0), "bloccate": s.get("ads_blocked_today", 0),
            "ore_richieste": q, "ore_bloccate": b, "top_bloccati": top, "versione": 5}


def collect_pihole():
    out = []
    for inst in CFG.get("pihole", []):
        try:
            d = pihole_stats(inst, secret(inst.get("password_segreta", "")))
            out.append({"nome": inst.get("nome") or "Pi-hole", "ok": True, "tipo": "Pi-hole", "latenza_ms": None, **d})
        except Exception as e:
            out.append({"nome": inst.get("nome") or "Pi-hole", "ok": False, "tipo": "Pi-hole", "err": short_err(e)})
    if out and not any(i["ok"] for i in out):
        set_source("pihole", {"istanze": out}, err=L("nessun Pi-hole raggiungibile", "no Pi-hole reachable"))
    else:
        set_source("pihole", {"istanze": out})


# ------------------------------------------------------------------ Proxmox
def proxmox_resources(url, token):
    if not token:
        raise RuntimeError(L("manca il token API di Proxmox", "Proxmox API token missing"))
    tok = token if token.startswith("PVEAPIToken") else "PVEAPIToken=" + token
    return http_get(f"{url.rstrip('/')}/api2/json/cluster/resources", headers={"Authorization": tok}).get("data") or []


def collect_proxmox():
    res = proxmox_resources(CFG.get("proxmox", {}).get("url", ""), secret("proxmox_token"))
    nodi, guest = [], []
    for r in res:
        if r.get("type") == "node":
            nodi.append({"nome": r.get("node"), "online": r.get("status") == "online", "cpu": r.get("cpu"),
                         "ram": r.get("mem"), "ram_tot": r.get("maxmem"), "disco": r.get("disk"),
                         "disco_tot": r.get("maxdisk"), "acceso_da": r.get("uptime")})
        elif r.get("type") in ("qemu", "lxc") and not r.get("template"):
            guest.append({"nome": r.get("name") or str(r.get("vmid")), "id": r.get("vmid"),
                          "tipo": "VM" if r.get("type") == "qemu" else "CT", "nodo": r.get("node"),
                          "acceso": r.get("status") == "running", "cpu": r.get("cpu"),
                          "ram": r.get("mem"), "ram_tot": r.get("maxmem"), "acceso_da": r.get("uptime")})
    nodi.sort(key=lambda n: n["nome"] or "")
    guest.sort(key=lambda g: (not g["acceso"], -(g["cpu"] or 0), g["nome"].lower()))
    set_source("proxmox", {"nodi": nodi, "guest": guest})


# ----------------------------------------------------------- Home Assistant
def _ha(path, url=None, token=None):
    c = CFG.get("home_assistant", {})
    tok = token or secret("home_assistant_token")
    if not tok:
        raise RuntimeError(L("manca il token di Home Assistant", "Home Assistant token missing"))
    return http_get(f"{(url or c.get('url', '')).rstrip('/')}{path}", headers={"Authorization": f"Bearer {tok}"})


def _ha_item(s):
    a = s.get("attributes") or {}
    return {"id": s.get("entity_id"), "nome": a.get("friendly_name") or s.get("entity_id"),
            "stato": s.get("state"), "unita": a.get("unit_of_measurement") or "", "classe": a.get("device_class") or ""}


def collect_ha():
    ents = [e for e in CFG.get("home_assistant", {}).get("entities", []) if isinstance(e, str) and e.strip()]
    if ents:
        out = []
        for e in ents[:16]:
            try:
                out.append(_ha_item(_ha(f"/api/states/{urllib.parse.quote(e.strip())}")))
            except urllib.error.HTTPError as err:
                if err.code != 404:
                    raise
                out.append({"id": e, "nome": e, "stato": None, "unita": "", "classe": "", "manca": True})
        set_source("homeassistant", {"entita": out})
        return
    # nessuna entità scelta: un riepilogo / no entities chosen: a summary
    states = _ha("/api/states")
    dom = lambda s: s.get("entity_id", "").split(".")[0]
    luci = [_ha_item(s)["nome"] for s in states if dom(s) == "light" and s.get("state") == "on"]
    persone = [(_ha_item(s)["nome"], s.get("state")) for s in states if dom(s) == "person"]
    set_source("homeassistant", {"riepilogo": {
        "luci": luci, "persone_casa": [p for p, st in persone if st == "home"], "persone": len(persone),
        "accesi": sum(1 for s in states if dom(s) in ("switch", "fan", "media_player") and s.get("state") in ("on", "playing")),
        "non_disponibili": sum(1 for s in states if s.get("state") == "unavailable"), "totale": len(states)}})


# --------------------------------------------------- widget fai da te / custom
def json_path(obj, path):
    """Valore in un JSON da un percorso tipo "data.0.temperature"."""
    cur = obj
    for k in [p for p in str(path or "").replace("[", ".").replace("]", "").split(".") if p != ""]:
        if isinstance(cur, list):
            try:
                cur = cur[int(k)]
            except (ValueError, IndexError):
                return None
        elif isinstance(cur, dict):
            if k not in cur:
                return None
            cur = cur[k]
        else:
            return None
    return cur


def json_paths(obj, prefix="", out=None, depth=0):
    """Elenco dei percorsi con un valore semplice (per aiutare a scegliere i campi)."""
    out = [] if out is None else out
    if len(out) >= 40 or depth > 5:
        return out
    if isinstance(obj, dict):
        for k, v in obj.items():
            json_paths(v, f"{prefix}.{k}" if prefix else str(k), out, depth + 1)
    elif isinstance(obj, list):
        for i, v in enumerate(obj[:3]):
            json_paths(v, f"{prefix}.{i}" if prefix else str(i), out, depth + 1)
    else:
        out.append((prefix, obj))
    return out


def custom_fetch(c, token=None):
    url = str(c.get("url") or "")
    if not url.startswith(("http://", "https://")):
        raise RuntimeError(L("indirizzo non valido", "invalid address"))
    tok = token if token is not None else secret(c.get("token_segreto", ""))
    h = {"Accept": "application/json"}
    if tok:
        h[c.get("intestazione") or "Authorization"] = tok
    return http_get(url, headers=h, timeout=10)


def _scalar(v):
    if isinstance(v, (dict, list)):
        return json.dumps(v, ensure_ascii=False)[:80]
    return v


def custom_values(c, data):
    campi = [f for f in c.get("campi") or [] if f.get("percorso")]
    if not campi:  # nessun campo scelto: i primi valori semplici / first simple values
        return [{"etichetta": p, "valore": v, "unita": ""} for p, v in json_paths(data)[:6]]
    return [{"etichetta": f.get("etichetta") or f["percorso"], "valore": _scalar(json_path(data, f["percorso"])),
             "unita": f.get("unita") or ""} for f in campi[:12]]


def collect_custom():
    out = {}
    for c in CFG.get("custom", []):
        cid = c.get("id")
        if not cid:
            continue
        try:
            out[cid] = {"ok": True, "valori": custom_values(c, custom_fetch(c)), "at": time.time()}
        except Exception as e:
            prev = ((SOURCES.get("custom") or {}).get("data") or {}).get(cid) or {}
            out[cid] = {"ok": False, "err": short_err(e), "valori": prev.get("valori"), "at": prev.get("at")}
            log(f"[custom {cid}] {short_err(e)}")
    set_source("custom", out)


# -------------------------------------------------------------- dispositivi
def ping(ip):
    try:
        r = subprocess.run(["ping", "-c", "1", "-W", "1", ip], stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, timeout=3)
        return r.returncode == 0
    except Exception:
        return None


def self_info(disk_path=None):
    """Salute di questo dispositivo (Raspberry Pi o Linux): temperatura, RAM, disco, alimentazione."""
    out = {}
    try:
        with open("/sys/class/thermal/thermal_zone0/temp") as f:
            out["temp"] = round(int(f.read().strip()) / 1000)
    except Exception:
        pass
    try:
        mem = {}
        with open("/proc/meminfo") as f:
            for line in f:
                k, v = line.split(":", 1)
                mem[k] = int(v.split()[0])
        out["ram_tot_mb"] = mem["MemTotal"] // 1024
        out["ram_libera_mb"] = mem.get("MemAvailable", mem["MemFree"]) // 1024
    except Exception:
        pass
    try:  # la cartella del programma sta sulla microSD
        st = os.statvfs(disk_path or BASE)
        out["sd_tot_gb"] = round(st.f_blocks * st.f_frsize / 1e9, 1)
        out["sd_libera_gb"] = round(st.f_bavail * st.f_frsize / 1e9, 1)
    except Exception:
        pass
    try:  # bit 0 = tensione bassa adesso, bit 2 = rallentato adesso, bit 16 = tensione bassa da quando è acceso
        with open("/sys/devices/platform/soc/soc:firmware/get_throttled") as f:
            v = int(f.read().strip(), 16)
        out["corrente_bassa"] = bool(v & 0x1)
        out["rallentato"] = bool(v & 0x4)
        out["corrente_bassa_prima"] = bool(v & 0x10000)
    except Exception:
        pass
    try:
        with open("/proc/uptime") as f:
            out["acceso_da_s"] = int(float(f.read().split()[0]))
    except Exception:
        pass
    return out


def collect_devices():
    out = []
    for d in CFG.get("dispositivi", []):
        item = {"id": d.get("id"), "nome": d["nome"], "descr": d.get("descr", ""), "wol": bool(d.get("mac")),
                "spegni": bool(d.get("ssh_utente")) and not d.get("questo")}
        if d.get("questo"):
            item["online"] = True
            item.update(self_info())
        else:
            item["online"] = ping(d.get("ip") or "")
            if d.get("salute") and item["online"] is not False:
                try:  # piccolo programma "salute" (extra/salute.py) installato su un altro dispositivo
                    item.update(http_get(d["salute"], timeout=4))
                    item["online"] = True
                except Exception:
                    pass
        out.append(item)
    set_source("dispositivi", {"lista": out})


def wake(dev_id):
    d = next((x for x in CFG.get("dispositivi", []) if x.get("id") == dev_id and x.get("mac")), None)
    if not d:
        raise ValueError(L("dispositivo sconosciuto", "unknown device"))
    mac = bytes.fromhex(d["mac"].replace(":", "").replace("-", ""))
    pkt = b"\xff" * 6 + mac * 16
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    for addr in (CFG.get("rete", {}).get("broadcast", "255.255.255.255"), "255.255.255.255"):
        try:
            s.sendto(pkt, (addr, 9))
        except OSError:
            pass
    s.close()
    add_event("wake", d["nome"], "info")
    save_state()


# ------------------------------------------------- spegnimento via SSH / shutdown
# Hommet ha una sua chiave SSH (creata la prima volta, in data/ssh). La parte pubblica va copiata sul PC.
# Hommet has its own SSH key (created the first time, in data/ssh). Its public part goes on the PC.
SSH_DIR = os.path.join(DATA_DIR, "ssh")
SSH_KEY = os.path.join(SSH_DIR, "hommet_ed25519")


def ssh_public_key():
    if not os.path.exists(SSH_KEY):
        os.makedirs(SSH_DIR, exist_ok=True)
        os.chmod(SSH_DIR, 0o700)
        try:
            subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-C", "hommet", "-f", SSH_KEY],
                           check=True, timeout=20, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        except FileNotFoundError:
            raise RuntimeError(L("ssh non è installato (usa l'immagine Docker di Hommet)", "ssh is not installed (use the Hommet Docker image)"))
    with open(SSH_KEY + ".pub", encoding="utf-8") as f:
        return f.read().strip()


def shutdown(dev_id):
    d = next((x for x in CFG.get("dispositivi", []) if x.get("id") == dev_id and x.get("ssh_utente") and x.get("ip")), None)
    if not d:
        raise ValueError(L("dispositivo sconosciuto", "unknown device"))
    ssh_public_key()  # crea la chiave se manca / create the key if missing
    cmd = d.get("comando_spegni") or "shutdown /s /t 0"  # Windows; Linux: sudo poweroff
    try:
        r = subprocess.run(["ssh", "-i", SSH_KEY, "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new",
                            "-o", "UserKnownHostsFile=" + os.path.join(SSH_DIR, "known_hosts"), "-o", "ConnectTimeout=6",
                            f"{d['ssh_utente']}@{d['ip']}", cmd],
                           timeout=20, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    except subprocess.TimeoutExpired:
        raise RuntimeError(L("il PC non risponde", "the PC is not responding"))
    if r.returncode not in (0, 255) or (r.returncode == 255 and "closed" not in r.stderr):  # 255 + "closed": si è già spento / already shutting down
        err = (r.stderr.strip().splitlines() or [""])[-1]
        if "Permission denied" in err:
            err = L("chiave non accettata: copia la chiave di Hommet sul PC", "key not accepted: copy Hommet's key to the PC")
        elif "Connection refused" in err or "timed out" in err:
            err = L("SSH non attivo sul PC", "SSH is not running on the PC")
        raise RuntimeError(err or L(f"errore {r.returncode}", f"error {r.returncode}"))
    add_event("shutdown", d["nome"], "info")
    save_state()


# --------------------------------------------------------- riavvio delle app
P.setdefault("riavvii", {})  # nome app TrueNAS -> ts ultimo riavvio
P.setdefault("tentativi", {})  # nome app -> {giu_da, n, t}: tentativi automatici per guasto


def telegram(testo):
    tok, chat = secret("telegram_token"), secret("telegram_chat_id")
    if not tok or not chat:
        return
    try:
        data = urllib.parse.urlencode({"chat_id": chat, "text": testo}).encode()
        urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{tok}/sendMessage", data=data),
                               timeout=10, context=_CTX_WEB).read()
    except Exception as e:
        log("[telegram]", short_err(e))


def app_by_truenas(name):
    for g in CFG.get("app", []):
        for a in g.get("app", []):
            if a.get("truenas") == name:
                return a
    return None


RESTART_TRIES = 3          # tentativi automatici per ogni guasto / automatic attempts per outage
_restarting = set()        # app con un riavvio in corso / apps being restarted right now


def _tn_job(tn, jid, limit=300):
    """Aspetta la fine di un job TrueNAS e solleva l'errore vero se fallisce.
    Waits for a TrueNAS job to finish and raises its real error if it fails."""
    if not isinstance(jid, int):
        return
    end = time.time() + limit
    while time.time() < end:
        j = tn.call("core.get_jobs", [[["id", "=", jid]], {"select": ["state", "error"]}])
        st = (j[0].get("state") if j else None) or ""
        if st == "SUCCESS":
            return
        if st in ("FAILED", "ABORTED"):
            err = (j[0].get("error") or st).strip().splitlines()
            raise TrueNASError((err[-1] if err else st)[:180])
        time.sleep(3)
    raise TrueNASError(L("TrueNAS non ha finito in tempo, controlla l'app", "TrueNAS did not finish in time, check the app"))


def restart_app(name, auto=False):
    """Riavvia (o avvia, se è ferma) un'app TrueNAS e aspetta l'esito.
    Ritorna False se l'app sta già partendo (niente da fare).
    Restarts (or starts, if stopped) a TrueNAS app and waits for the result.
    Returns False if the app is already starting."""
    global _dirty
    a = app_by_truenas(name)
    if not a:
        raise ValueError(L("app sconosciuta", "unknown app"))
    with LOCK:
        busy = name in _restarting
        _restarting.add(name)
    if busy:
        raise RuntimeError(L("riavvio già in corso", "restart already in progress"))
    try:
        c = CFG.get("truenas", {})
        with TrueNASWS(c.get("url", ""), tn_key()) as tn:
            q = tn.call("app.query", [[["name", "=", name]], {"select": ["name", "state"]}])
            if not q:
                raise TrueNASError(L(f"app {name} non trovata su TrueNAS", f"app {name} not found on TrueNAS"))
            st = (q[0].get("state") or "").upper()
            if st == "DEPLOYING":
                if auto:
                    return False
                raise RuntimeError(L("sta già partendo, attendi un paio di minuti", "it is already starting, wait a couple of minutes"))
            method = "app.start" if st in ("STOPPED", "CRASHED") else "app.redeploy"
            _tn_job(tn, tn.call(method, [name]))
    finally:
        _restarting.discard(name)
    with LOCK:
        P["riavvii"][name] = time.time()
        _dirty = True
    add_event("restart_auto" if auto else "restart", a["nome"], "info")
    save_state()
    telegram(L(f"🔄 Hommet: {a['nome']} riavviato" + (" in automatico perché non rispondeva." if auto else " dalla homescreen."),
               f"🔄 Hommet: {a['nome']} restarted" + (" automatically because it was not responding." if auto else " from the homescreen.")))
    threading.Timer(60, lambda: _wake.get("kuma") and _wake["kuma"].set()).start()
    return True


def _auto_restart(a, giu_da, n):
    """Un tentativo automatico, in un thread a parte (il riavvio può durare minuti).
    One automatic attempt, in its own thread (a restart can take minutes)."""
    global _dirty
    name = a["truenas"]
    try:
        if restart_app(name, auto=True) is False:  # sta già partendo: non conta come tentativo
            with LOCK:
                P["tentativi"][name] = {"giu_da": giu_da, "n": n - 1, "t": time.time()}
            return
    except Exception as e:
        with LOCK:
            P["riavvii"][name] = time.time()
            _dirty = True
        log(f"riavvio di {a['nome']} non riuscito ({n}/{RESTART_TRIES}): {short_err(e)}")
        if n >= RESTART_TRIES:
            add_event("restart_fail", a["nome"], "errore")
            telegram(L(f"⚠️ Hommet: non sono riuscito a riavviare {a['nome']} dopo {n} tentativi ({short_err(e)}).",
                       f"⚠️ Hommet: could not restart {a['nome']} after {n} attempts ({short_err(e)})."))
        save_state()


def find_monitor(mons, name):
    """Monitor di Uptime Kuma per un'app: prima il nome uguale ("Immich"), poi quello che lo contiene ("Immich ML").
    Uptime Kuma monitor of an app: exact name first, then a name that contains it."""
    nm = lambda v: re.sub(r"[^a-z0-9]", "", str(v or "").lower())
    bare = lambda v: re.sub(r"^(HTTPS?|DNS|Ping|TCP|Keyword)\s+", "", str(v or ""), flags=re.I)
    n = nm(name)
    if not n:
        return None
    return (next((m for m in mons if n in (nm(m["nome"]), nm(bare(m["nome"])))), None)
            or next((m for m in mons if n in nm(m["nome"])), None))


# ------------------------------------------------- diagnosi in parole semplici / plain-words diagnosis
DIAG = {"ora": None}  # la causa comune dei servizi giù, se c'è / the common cause of the services that are down, if any


def _host(url):
    try:
        return (urllib.parse.urlparse(str(url or "")).hostname or "").lower()
    except ValueError:
        return ""


def _home_host(h):
    """Indirizzo della rete di casa? I siti pubblici non dicono su quale macchina gira l'app.
    Home network address? Public names don't tell which machine runs the app."""
    return is_local(h) or ("." not in h and ":" not in h and h != "") or h.endswith((".local", ".lan", ".home", ".home.arpa", ".internal"))


_IPS = {}  # nome -> [ip o None, ora]: se il DNS si ferma insieme al resto, vale l'ultimo indirizzo / last known address


def _machine(h):
    """Nome → indirizzo IP: immich.casa e paperless.casa possono stare sulla stessa macchina.
    Name → IP address: immich.home and paperless.home may be on the same machine."""
    if not h or is_local(h):
        return h
    c = _IPS.get(h)
    if not c or time.time() - c[1] > (3600 if c[0] else 600):
        try:
            ip = socket.getaddrinfo(h, None, socket.AF_INET, socket.SOCK_STREAM)[0][4][0]
        except (OSError, UnicodeError):
            ip = c[0] if c else None
        c = _IPS[h] = [ip, time.time()]
    return c[0] or h


def host_alive(host, port=None):
    """Risponde al ping, o almeno sulla porta (c'è chi blocca il ping) / answers ping, or at least on the port."""
    if ping(host):
        return True
    if not port:
        return False
    try:
        socket.create_connection((host, port), timeout=3).close()
        return True
    except ConnectionRefusedError:
        return True  # ha risposto "no": è acceso / it said "no": it is on
    except OSError:
        return False


def diagnose():
    """Più servizi giù insieme: cerca la macchina che li ospita e controlla se è lei il problema.
    Several services down together: find the machine that hosts them and check whether that is the problem."""
    mons = ((SOURCES.get("kuma") or {}).get("data") or {}).get("monitor", [])
    # indirizzi cercati anche quando va tutto bene, così sono pronti se il DNS cade / looked up while all is well too
    where = {u: _machine(_host(u)) for g in CFG.get("app", []) for u in (str(a.get("url") or "") for a in g.get("app", []))}
    tn_url = CFG.get("truenas", {}).get("url", "")
    nas = _machine(_host(tn_url))
    if not any(m.get("stato") == 0 for m in mons):
        return None
    devs = {_machine(str(d.get("ip")).lower()): d for d in CFG.get("dispositivi", []) if d.get("ip")}
    mine = {h for h, d in devs.items() if d.get("questo")} | {"localhost", "127.0.0.1", "::1"}
    groups = {}  # macchina -> {nome monitor: monitor}
    ports = {}
    for g in CFG.get("app", []):
        for a in g.get("app", []):
            m = find_monitor(mons, a.get("monitor"))
            h = nas if a.get("truenas") and nas else where[str(a.get("url") or "")]
            if not m or h in mine or not (h == nas and nas or _home_host(h)):
                continue
            groups.setdefault(h, {})[m["nome"]] = m
            if h not in ports:
                try:
                    u = urllib.parse.urlparse(tn_url if h == nas else a.get("url"))
                    ports[h] = u.port or (443 if u.scheme == "https" else 80)
                except ValueError:
                    pass
    down = {h: [m for m in ms.values() if m.get("stato") == 0] for h, ms in groups.items()}
    down = {h: ms for h, ms in down.items() if ms}
    label = lambda h: "NAS" if h == nas else (devs.get(h) or {}).get("nome") or h
    res = lambda tipo, h, ms, **k: {"tipo": tipo, "nas": h == nas and bool(nas), "nome": label(h) if h else "",
                                    "monitor": [m["nome"] for m in ms], **k}
    dead = [h for h in down if not host_alive(h, ports.get(h))]
    if len(dead) > 1:  # più macchine spente: se nient'altro risponde è la rete / if nothing else answers it is the network
        others = [h for h in set(devs) | set(groups) if h not in dead and h not in mine]
        if not any(host_alive(h, ports.get(h)) for h in others):
            return res("rete", "", [m for h in dead for m in down[h]])
    if dead:
        h = max(dead, key=lambda x: len(down[x]))
        return res("spento", h, down[h])
    for h, ms in sorted(down.items(), key=lambda x: -len(x[1])):
        if len(ms) < 2:
            break
        tn = SOURCES.get("truenas") or {}
        up = (tn.get("data") or {}).get("acceso_da")
        if h == nas and tn.get("ok") and up is not None and up < 900:
            return res("riavvio", h, ms, da=time.time() - up)
        times = [m["giu_da"] for m in ms if m.get("giu_da")]
        together = len(times) == len(ms) and max(times) - min(times) <= 600
        if together or len(ms) == len(groups[h]):
            return res("app", h, ms)
    return None


def auto_restart_check():
    cfg = CFG.get("riavvio_automatico", {})
    if not cfg.get("attivo"):
        return
    d = DIAG["ora"]
    if d and (d["tipo"] == "rete" or d["tipo"] == "spento" and d["nas"]):
        return  # NAS irraggiungibile: i tentativi andrebbero sprecati / NAS unreachable: attempts would be wasted
    wait = cfg_int("riavvio_automatico", "minuti", 5) * 60
    mons = ((SOURCES.get("kuma") or {}).get("data") or {}).get("monitor", [])
    for g in CFG.get("app", []):
        for a in g.get("app", []):
            name = a.get("truenas")
            if not name or not a.get("monitor") or name in _restarting:
                continue
            m = find_monitor(mons, a["monitor"])
            if not m or m.get("stato") != 0 or not m.get("giu_da"):
                continue
            giu = m["giu_da"]
            tr = P["tentativi"].get(name) or {}
            if tr.get("giu_da") != giu:  # guasto nuovo / new outage
                tr = {"giu_da": giu, "n": 0, "t": 0}
            n = tr["n"]
            # 1° tentativo dopo "minuti", poi attese doppie (es. 5, +10, +20 min) / first after "minutes", then doubling
            if n >= RESTART_TRIES or time.time() - giu < wait or time.time() - tr["t"] < wait * (2 ** n if n else 0):
                continue
            with LOCK:
                P["tentativi"][name] = {"giu_da": giu, "n": n + 1, "t": time.time()}
            log(f"riavvio automatico di {a['nome']} (tentativo {n + 1}/{RESTART_TRIES})")
            threading.Thread(target=_auto_restart, args=(a, giu, n + 1), daemon=True).start()


def collect_kuma_and_restart():
    collect_kuma()
    try:
        DIAG["ora"] = diagnose()
    except Exception as e:  # la diagnosi è un aiuto: non deve fermare il resto / just a help: never stop the rest
        DIAG["ora"] = None
        log("[diagnosi]", short_err(e))
    auto_restart_check()


# ------------------------------------------------------- nuova versione
UPDATE = {"latest": None}


def _ver(v):
    m = re.fullmatch(r"v?(\d+)\.(\d+)(?:\.(\d+))?", str(v).strip())
    return tuple(int(x or 0) for x in m.groups()) if m else None


def check_update():
    """Guarda su GitHub se c'è una versione più nuova (solo il numero, nessun dato inviato).
    Checks GitHub for a newer version (only reads tags, sends no data)."""
    tags = http_get("https://api.github.com/repos/Leomet9uno/Hommet/tags?per_page=30",
                    headers={"Accept": "application/vnd.github+json"}, timeout=10, verify=True)
    best = max((v for v in (_ver(t.get("name", "")) for t in tags) if v), default=None)
    if best and best > _ver(VERSION):
        UPDATE["latest"] = ".".join(map(str, best))
        log(L(f"è disponibile Hommet {UPDATE['latest']} (hai la {VERSION})",
              f"Hommet {UPDATE['latest']} is available (you have {VERSION})"))
    else:
        UPDATE["latest"] = None


def _check_seconds():
    try:
        return max(15, min(600, int(CFG.get("secondi_controllo") or 30)))
    except (TypeError, ValueError):
        return 30


# --------------------------------------------------------------- scheduler
JOBS = [
    ("kuma", collect_kuma_and_restart, _check_seconds()),
    ("adguard", collect_adguard, 60),
    ("dispositivi", collect_devices, 45),
    ("truenas", collect_truenas, 60),
    ("scrutiny", collect_scrutiny, 300),
    ("paperless", collect_paperless, 300),
    ("calendario", collect_calendar, 900),
    ("rss", collect_rss, 1800),
    ("hetzner", collect_hetzner, 3600),
    ("pihole", collect_pihole, 60),
    ("proxmox", collect_proxmox, 60),
    ("homeassistant", collect_ha, 60),
    ("custom", collect_custom, 120),
    ("versione", check_update, 12 * 3600),
]
_wake = {}


def run_job(name, fn, every):
    ev = threading.Event()
    _wake[name] = ev
    while True:
        try:
            fn()
        except Exception as e:
            set_source(name, err=short_err(e))
            if os.environ.get("DEBUG"):
                traceback.print_exc()
        ev.wait(every)
        ev.clear()


def saver():
    while True:
        time.sleep(300)
        try:
            save_state()
        except Exception as e:
            log("salvataggio stato non riuscito:", e)


# ------------------------------------------------------------------- pagina
def build_payload():
    hours = 24
    strips = kuma_strips(hours)
    with LOCK:
        src = {k: dict(v) for k, v in SOURCES.items()}
        eventi = list(P["eventi"][:12])
    if src.get("kuma", {}).get("data"):
        src["kuma"]["data"] = {"monitor": [{**m, "storia": strips.get(m["nome"], [None] * hours)}
                                           for m in src["kuma"]["data"]["monitor"]]}
    return {
        "ora": now_rome().isoformat(timespec="seconds"),
        "ts": time.time(),
        "nome": CFG.get("nome", "Hommet"),
        "persona": CFG.get("persona", ""),
        "app": CFG.get("app", []),
        "fonti": src,
        "eventi": eventi,
        "diagnosi": DIAG["ora"],
        "layout": load_json(LAYOUT_FILE, []),
        "riavvio": {"attivo": bool(CFG.get("riavvio_automatico", {}).get("attivo")),
                    "minuti": cfg_int("riavvio_automatico", "minuti", 5)},
        "riavvii": dict(P["riavvii"]),
        "attivi": active_widgets(),
        "primo_avvio": first_run(),
        "lingua": CFG.get("lingua"),  # None al primo avvio: la pagina usa la lingua del browser
        "tema": CFG.get("tema") if CFG.get("tema") in THEMES else "classic",
        "link_truenas": _link("truenas", "truenas"),
        "link_uptime": _link("uptime_kuma", "uptime"),
        "link_adguard": _link("adguard", "adguard"),
        "link_paperless": _link("paperless", "paperless"),
        "link_pihole": _link("pihole", "pihole"),
        "link_proxmox": _link("proxmox", "proxmox"),
        "link_homeassistant": _link("home_assistant", "homeassistant"),
        "custom": [{"id": c["id"], "nome": c.get("nome") or L("Widget", "Widget"), "link": c.get("link")}
                   for c in CFG.get("custom", []) if c.get("id")],
        "versione": VERSION,
        "link_calendario": CFG.get("calendario", {}).get("link"),
        "titolo_rss": CFG.get("rss_titolo"),
    }


def _link(section, app_name):
    """Indirizzo da aprire cliccando un widget: "link" nelle impostazioni, poi l'app con quel nome, poi l'url."""
    c = CFG.get(section)
    if isinstance(c, list):
        c = c[0] if c else {}
    c = c or {}
    if c.get("link") or c.get("url_pubblico"):
        return c.get("link") or c.get("url_pubblico")
    n = re.sub(r"[^a-z0-9]", "", app_name.lower())
    for g in CFG.get("app", []):
        for a in g.get("app", []):
            if re.sub(r"[^a-z0-9]", "", str(a.get("nome", "")).lower()).startswith(n) and a.get("url"):
                return a["url"]
    u = c.get("url") or ""
    return None if re.search(r"//(127\.|localhost)", u) else (u or None)


def active_widgets():
    """Widget da mostrare: solo quelli dei servizi configurati."""
    on = {
        "adg": bool(CFG.get("adguard") or CFG.get("pihole")),
        "pve": bool(CFG.get("proxmox", {}).get("url")),
        "ha": bool(CFG.get("home_assistant", {}).get("url")),
        "svc": bool(CFG.get("uptime_kuma", {}).get("url")),
        "nas": bool(CFG.get("truenas", {}).get("url")),
        "bak": bool(CFG.get("truenas", {}).get("url")),
        "dev": bool(CFG.get("dispositivi")),
        "act": True,
        "cal": bool(calendars()),
        "doc": bool(CFG.get("paperless", {}).get("url")),
        "rss": bool(CFG.get("rss")),
        "scr": bool(CFG.get("scrutiny", {}).get("url")),  # non è un widget: serve al riquadro NAS
    }
    return [k for k, v in on.items() if v] + [c["id"] for c in CFG.get("custom", []) if c.get("id")]


MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".ttf": "font/ttf", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".png": "image/png",
        ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json"}


# ------------------------------------------------------- configurazione web
CFG_FILE = os.path.join(CFG_DIR, "settings.json")
SEC_FILE = os.path.join(CFG_DIR, "secrets.json")
SECRET_KEYS = ["password_pagina", "truenas_chiave_api", "paperless_token", "hetzner_token",
               "telegram_token", "telegram_chat_id", "proxmox_token", "home_assistant_token"]


def first_run():
    return not (os.path.exists(CFG_FILE) or os.path.exists(os.path.join(CFG_DIR, "impostazioni.json")))


def config_view():
    """Impostazioni per la pagina di configurazione: i segreti NON vengono mai inviati, solo se ci sono."""
    keys = set(SECRET_KEYS)
    for a in CFG.get("adguard", []):
        keys.update([a.get("utente_segreto", ""), a.get("password_segreta", "")])
    for a in CFG.get("pihole", []):
        keys.add(a.get("password_segreta", ""))
    for c in CFG.get("custom", []):
        keys.add(c.get("token_segreto", ""))
    keys.discard("")
    present = {k: bool(secret(k)) for k in keys}
    cals = [{"nome": c.get("nome", ""), "colore": c.get("colore", "#5B8CFF"),
             "presente": bool(c.get("url")) and not str(c.get("url")).startswith(("INSERISCI", "PASTE_HERE"))}
            for c in (SEC.get("calendari_ical") or [])]
    return {"impostazioni": CFG, "segreti": present, "calendari": cals,
            "primo_avvio": first_run(), "lingua": CFG.get("lingua"),
            "versione": VERSION, "nuova_versione": UPDATE["latest"], "password_env": bool(os.environ.get("HOMMET_PASSWORD")), "fuso_attivo": TZ_NAME}


def _write_json(path, data, private=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    if private:
        os.chmod(tmp, 0o600)
    os.replace(tmp, path)


def save_config(body):
    """Salva impostazioni e segreti. Un segreto vuoto = tieni quello di prima; null = cancellalo."""
    new_cfg = body.get("impostazioni")
    if not isinstance(new_cfg, dict):
        raise ValueError(L("impostazioni non valide", "invalid settings"))
    tz = str(new_cfg.get("fuso_orario") or "").strip()
    if tz:
        try:
            ZoneInfo(tz)
        except Exception:
            raise ValueError(L(f"fuso orario sconosciuto: {tz} (esempio: Europe/Rome)", f"unknown time zone: {tz} (example: Europe/London)"))
        new_cfg["fuso_orario"] = tz
    sec = dict(SEC)
    for k, v in (body.get("segreti") or {}).items():
        if not isinstance(k, str) or len(k) > 80:
            continue
        if v is None:
            sec.pop(k, None)
        elif isinstance(v, str) and v != "":
            sec[k] = v
    if "calendari" in body:  # [{nome, colore, url}] url vuoto = tieni quello con lo stesso indice
        old = SEC.get("calendari_ical") or []
        cals = []
        for i, c in enumerate(body.get("calendari") or []):
            oi = c.get("indice") if isinstance(c.get("indice"), int) else i  # posizione nel file di prima
            url = (c.get("url") or "").strip() or (old[oi].get("url") if 0 <= oi < len(old) else "")
            if url:
                cals.append({"nome": str(c.get("nome") or "")[:60], "colore": str(c.get("colore") or "#5B8CFF")[:20], "url": url})
        sec["calendari_ical"] = cals
    _write_json(SEC_FILE, _remap(sec, KEYS_IT_EN), private=True)
    _write_json(CFG_FILE, _remap(new_cfg, KEYS_IT_EN))
    log(L("impostazioni salvate dalla pagina: riavvio", "settings saved from the page: restarting"))
    restart_hommet()


def restart_hommet():
    save_state(force=True)

    def _restart():
        time.sleep(0.8)
        os.execv(sys.executable, [sys.executable, "-u"] + sys.argv)
    threading.Thread(target=_restart, daemon=True).start()


def clean_layout(lay):
    return [{"id": x["id"], "w": x.get("w") if x.get("w") in (1, 2, 4) else 1, "on": bool(x.get("on", True))}
            for x in lay if isinstance(x, dict) and (str(x.get("id")) in WIDGET_IDS or CUSTOM_ID.fullmatch(str(x.get("id"))))]


# ------------------------------------------------- backup e ripristino / backup and restore
# Un solo file .json: impostazioni, disposizione e misure dello spazio in chiaro. Password, chiavi, link dei calendari
# e chiave SSH ci sono solo se richiesti, e sempre cifrati con una password scelta apposta.
# One .json file: settings, layout and space history in the clear. Passwords, keys, calendar links and the SSH key
# are there only on request, and always encrypted with a password chosen for the file.
BACKUP_FORMAT = 1


def _seal_keys(password, salt):
    k = hashlib.scrypt(password.encode(), salt=salt, n=2 ** 15, r=8, p=1, maxmem=64 * 1024 * 1024, dklen=64)
    return k[:32], k[32:]


def _xor_stream(key, data):
    """HMAC-SHA256 a contatore: la libreria standard di Python non ha AES. La chiave è nuova a ogni file (sale casuale).
    HMAC-SHA256 in counter mode: Python's standard library has no AES. The key is new for each file (random salt)."""
    out = bytearray()
    for i in range(0, len(data), 32):
        pad = hmac.digest(key, (i // 32).to_bytes(8, "big"), "sha256")
        out += bytes(a ^ b for a, b in zip(data[i:i + 32], pad))
    return bytes(out)


def seal(obj, password):
    salt = os.urandom(16)
    k_enc, k_mac = _seal_keys(password, salt)
    ct = _xor_stream(k_enc, json.dumps(obj, ensure_ascii=False).encode())
    tag = hmac.digest(k_mac, b"hommet-backup-1" + salt + ct, "sha256")
    return {k: base64.b64encode(v).decode() for k, v in (("salt", salt), ("data", ct), ("check", tag))}


def unseal(box, password):
    try:
        salt, ct, tag = (base64.b64decode(box[k], validate=True) for k in ("salt", "data", "check"))
    except Exception:
        raise ValueError(L("il file di backup è rovinato", "the backup file is damaged"))
    k_enc, k_mac = _seal_keys(password, salt)
    if not hmac.compare_digest(hmac.digest(k_mac, b"hommet-backup-1" + salt + ct, "sha256"), tag):
        raise ValueError(L("password del backup sbagliata (o file rovinato)", "wrong backup password (or damaged file)"))
    return json.loads(_xor_stream(k_enc, ct))


def make_backup(body, ip):
    keys = sorted(KEYS_IT_EN.get(k, k) for k in SEC if k == "calendari_ical" and SEC[k] or secret(k))
    with LOCK:
        space = json.loads(json.dumps(P["spazio"]))
    out = {"hommet_backup": BACKUP_FORMAT, "version": VERSION, "date": now_rome().isoformat(timespec="seconds"),
           "settings": _remap(CFG, KEYS_IT_EN), "layout": load_json(LAYOUT_FILE, []), "space": space, "keys": keys}
    if not body.get("chiavi"):
        return out
    # Le chiavi escono da Hommet solo da qui: serve la password della pagina, non basta essere già entrati
    # Keys only leave Hommet from here: the page password is needed, being signed in is not enough
    pw = page_password()
    if not pw:
        raise ValueError(L("per includere le chiavi imposta prima una password della pagina", "to include the keys, set a page password first"))
    if login_blocked(ip):
        raise ValueError(L("troppi tentativi: riprova tra 10 minuti", "too many attempts: try again in 10 minutes"))
    if not hmac.compare_digest(str(body.get("password_pagina") or "").encode(), pw.encode()):
        login_failed(ip)
        time.sleep(1.5)
        raise ValueError(L("password della pagina sbagliata", "wrong page password"))
    login_ok(ip)
    file_pw = str(body.get("password_file") or "")
    if len(file_pw) < 8:
        raise ValueError(L("la password del backup deve avere almeno 8 caratteri", "the backup password must be at least 8 characters"))
    private = {"secrets": _remap(SEC, KEYS_IT_EN)}
    try:
        with open(SSH_KEY, encoding="utf-8") as f, open(SSH_KEY + ".pub", encoding="utf-8") as g:
            private["ssh_key"], private["ssh_key_pub"] = f.read(), g.read()
    except FileNotFoundError:
        pass
    out["sealed"] = seal(private, file_pw)
    return out


def _check_settings(cfg):
    """Un file sbagliato non deve impedire a Hommet di ripartire / a wrong file must not stop Hommet from starting."""
    rows = lambda v: isinstance(v, list) and all(isinstance(x, dict) for x in v)
    ok = isinstance(cfg, dict) and all(rows(cfg.get(k) or []) for k in ("app", "adguard", "pihole", "dispositivi", "rss", "custom")) \
        and all(rows(g.get("app") or []) for g in cfg.get("app") or []) \
        and all(rows(c.get("campi") or []) for c in cfg.get("custom") or []) \
        and all(isinstance(cfg.get(k, {}), dict) for k in ("truenas", "uptime_kuma", "scrutiny", "paperless", "calendario", "hetzner",
                                                           "proxmox", "home_assistant", "rete", "riavvio_automatico"))
    if not ok:
        raise ValueError(L("le impostazioni nel file non sono valide", "the settings in the file are not valid"))


def _clean_space(sp):
    out = {}
    for kind in ("nas", "hetzner"):
        try:
            days = [[date.fromisoformat(d).isoformat(), int(u), int(t)] for d, u, t in sp[kind]["giorni"]]
            out[kind] = {"nome": sp[kind]["nome"], "giorni": sorted(days)[-SPACE_KEEP:]}
        except Exception:
            pass
    return {k: v for k, v in out.items() if v["giorni"]}


def restore_backup(body):
    """Rimette tutto dal file. Ritorna i nomi delle chiavi ancora da inserire a mano.
    Puts everything back from the file. Returns the names of the keys still to be typed in."""
    b = body.get("file")
    if not isinstance(b, dict) or not isinstance(b.get("hommet_backup"), int) or "settings" not in b:
        raise ValueError(L("questo non è un backup di Hommet", "this is not a Hommet backup"))
    if b["hommet_backup"] > BACKUP_FORMAT:
        raise ValueError(L("backup fatto con una versione più nuova: prima aggiorna Hommet", "backup made with a newer version: update Hommet first"))
    cfg = _remap(b["settings"], KEYS_EN_IT)
    _check_settings(cfg)
    private = {}
    if b.get("sealed") and not body.get("senza_chiavi"):
        private = unseal(b["sealed"], str(body.get("password_file") or ""))
    sec = {**SEC, **_remap(private.get("secrets") or {}, KEYS_EN_IT)}
    # tutto controllato: da qui si scrive. Prima una copia di com'era / all checked: now we write. First, a copy of how it was
    for path in (CFG_FILE, SEC_FILE):
        if os.path.exists(path):
            _write_json(path[:-5] + ".before-restore.json", load_json(path, {}), private=True)
    if private.get("ssh_key") and private.get("ssh_key_pub"):
        os.makedirs(SSH_DIR, exist_ok=True)
        os.chmod(SSH_DIR, 0o700)
        for path, text, mode in ((SSH_KEY, private["ssh_key"], 0o600), (SSH_KEY + ".pub", private["ssh_key_pub"], 0o644)):
            with open(os.open(path + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, mode), "w", encoding="utf-8") as f:
                f.write(text)
            os.replace(path + ".tmp", path)
    if isinstance(b.get("layout"), list):
        _write_json(LAYOUT_FILE, clean_layout(b["layout"]))
    space = _clean_space(b.get("space") or {})
    with LOCK:
        for kind, sp in space.items():  # se qui ci sono già più misure, restano queste / if there are more here, keep them
            if len(sp["giorni"]) > len((P["spazio"].get(kind) or {}).get("giorni", [])):
                P["spazio"][kind] = sp
    _write_json(SEC_FILE, _remap(sec, KEYS_IT_EN), private=True)
    _write_json(CFG_FILE, _remap(cfg, KEYS_IT_EN))
    log(L("impostazioni ripristinate da un backup: riavvio", "settings restored from a backup: restarting"))
    restart_hommet()
    return [k for k in b.get("keys") or [] if isinstance(k, str) and not sec.get(KEYS_EN_IT.get(k, k))]


def test_service(kind, c, sec):
    """Pulsante "Prova": controlla indirizzo e chiave senza salvare niente."""
    gs = lambda k: (sec or {}).get(k) or secret(k)
    url = str(c.get("url") or "").rstrip("/")
    if kind == "truenas":
        with TrueNASWS(url, gs("truenas_chiave_api") or "") as tn:
            info = tn.call("system.info")
            pools = tn.call("pool.query")
        return L(f"collegato · {info.get('hostname', 'TrueNAS')}, {len(pools)} pool",
                 f"connected · {info.get('hostname', 'TrueNAS')}, {len(pools)} pool(s)")
    if kind == "uptime_kuma":
        page = http_get(f"{url}/api/status-page/{c.get('pagina') or 'home'}")
        n = sum(len(g.get("monitorList", [])) for g in page.get("publicGroupList", []))
        return L(f"collegato · {n} monitor", f"connected · {n} monitors")
    if kind == "adguard":
        st = http_get(f"{url}/control/stats", auth=(c.get("utente") or gs(c.get("utente_segreto", "")) or "",
                                                    c.get("password") or gs(c.get("password_segreta", "")) or ""))
        return L(f"collegato · {st.get('num_dns_queries', 0):,} richieste".replace(",", "."),
                 f"connected · {st.get('num_dns_queries', 0):,} queries")
    if kind == "scrutiny":
        s = http_get(f"{url}/api/summary")
        return L(f"collegato · {len((s.get('data') or {}).get('summary') or {})} dischi",
                 f"connected · {len((s.get('data') or {}).get('summary') or {})} disks")
    if kind == "paperless":
        d = http_get(f"{url}/api/documents/?page_size=1", headers={"Authorization": f"Token {gs('paperless_token')}", "Accept": "application/json"})
        return L(f"collegato · {d.get('count', 0)} documenti", f"connected · {d.get('count', 0)} documents")
    if kind == "calendario":
        u = c.get("url") or ""
        if not u and isinstance(c.get("indice"), int):  # link già salvato (non viene mai mandato alla pagina)
            old = SEC.get("calendari_ical") or []
            u = old[c["indice"]].get("url", "") if c["indice"] < len(old) else ""
        t = fetch_ics(u)
        if "BEGIN:VCALENDAR" not in t:
            raise RuntimeError(L("non è un link iCal", "not an iCal link"))
        return L(f"collegato · {t.count('BEGIN:VEVENT')} eventi", f"connected · {t.count('BEGIN:VEVENT')} events")
    if kind == "rss":
        items = parse_feed(http_get(c.get("url") or "", as_json=False, timeout=12), "")
        return L(f"collegato · {len(items)} articoli", f"connected · {len(items)} articles")
    if kind == "hetzner":
        r = http_get("https://api.hetzner.com/v1/storage_boxes", headers={"Authorization": f"Bearer {gs('hetzner_token')}"}, timeout=12, verify=True)
        return L(f"collegato · {len(r.get('storage_boxes') or [])} Storage Box", f"connected · {len(r.get('storage_boxes') or [])} Storage Box(es)")
    if kind == "pihole":
        pw = c.get("password") or gs(c.get("password_segreta", "")) or ""
        d = pihole_stats(c, pw)
        return L(f"collegato · Pi-hole v{d['versione']}, " + f"{d['richieste']:,} richieste".replace(",", "."),
                 f"connected · Pi-hole v{d['versione']}, {d['richieste']:,} queries")
    if kind == "proxmox":
        res = proxmox_resources(url, gs("proxmox_token"))
        n = sum(1 for r in res if r.get("type") == "node")
        g = sum(1 for r in res if r.get("type") in ("qemu", "lxc") and not r.get("template"))
        return L(f"collegato · {n} nodi, {g} VM/container", f"connected · {n} node(s), {g} VMs/containers")
    if kind == "home_assistant":
        info = _ha("/api/config", url=url, token=gs("home_assistant_token"))
        missing = []
        for e in [x for x in (c.get("entities") or []) if isinstance(x, str) and x.strip()][:16]:
            try:
                _ha(f"/api/states/{urllib.parse.quote(e.strip())}", url=url, token=gs("home_assistant_token"))
            except urllib.error.HTTPError as err:
                if err.code == 404:
                    missing.append(e.strip())
                else:
                    raise
        msg = L(f"collegato · {info.get('location_name', 'Home Assistant')} {info.get('version', '')}",
                f"connected · {info.get('location_name', 'Home Assistant')} {info.get('version', '')}")
        if missing:
            raise RuntimeError(L(f"collegato, ma queste entità non esistono: {', '.join(missing)}",
                                 f"connected, but these entities don't exist: {', '.join(missing)}"))
        return msg
    if kind == "custom":
        tok = c.get("token")
        if tok is None or tok == "":
            tok = gs(c.get("token_segreto", "")) or ""
        data = custom_fetch(c, tok)
        if any(f.get("percorso") for f in c.get("campi") or []):
            vals = custom_values(c, data)
            missing = [v["etichetta"] for v in vals if v["valore"] is None]
            shown = ", ".join(f"{v['etichetta']} = {v['valore']}{v['unita']}" for v in vals if v["valore"] is not None)
            if missing:
                raise RuntimeError(L(f"collegato, ma non trovo: {', '.join(missing)}. Percorsi disponibili: ",
                                     f"connected, but can't find: {', '.join(missing)}. Available paths: ")
                                   + ", ".join(p for p, _ in json_paths(data)[:15]))
            return L("collegato · ", "connected · ") + shown
        return L("collegato · percorsi disponibili: ", "connected · available paths: ") + \
            ", ".join(f"{p} ({str(_scalar(v))[:20]})" for p, v in json_paths(data)[:15])
    if kind == "ping":
        ok = ping(c.get("ip") or "")
        if not ok:
            raise RuntimeError(L("non risponde al ping", "no ping reply"))
        return L("risponde", "online")
    raise ValueError(L("servizio sconosciuto", "unknown service"))


# ------------------------------------------------------------ password pagina
def page_password():
    return os.environ.get("HOMMET_PASSWORD") or secret("password_pagina")


def _cookie_key():
    path = os.path.join(DATA_DIR, "chiave_sessione")
    try:
        with open(path, "rb") as f:
            k = f.read()
        if len(k) >= 32:
            return k
    except FileNotFoundError:
        pass
    k = os.urandom(32)
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(path, "wb") as f:
        f.write(k)
    os.chmod(path, 0o600)
    return k


def session_token():
    pw = page_password() or ""
    return hmac.new(_cookie_key(), b"hommet:" + hashlib.sha256(pw.encode()).digest(), "sha256").hexdigest()


# --- tentativi di login / login attempts: dopo 5 errori, stop per 10 minuti (per indirizzo)
_FAILS = {}  # ip -> [errori, bloccato_fino_a]
_FAILS_LOCK = threading.Lock()
MAX_FAILS, BLOCK_SECONDS = 5, 600


def login_blocked(ip):
    with _FAILS_LOCK:
        f = _FAILS.get(ip)
        return bool(f) and f[1] > time.time()


def login_failed(ip):
    with _FAILS_LOCK:
        if len(_FAILS) > 1000:  # pulizia / cleanup
            now = time.time()
            for k in [k for k, v in _FAILS.items() if v[1] < now]:
                _FAILS.pop(k, None)
        f = _FAILS.setdefault(ip, [0, 0])
        f[0] += 1
        if f[0] >= MAX_FAILS:
            f[0], f[1] = 0, time.time() + BLOCK_SECONDS
            log(L(f"troppi tentativi di login da {ip}: bloccato per 10 minuti",
                  f"too many login attempts from {ip}: blocked for 10 minutes"))


def login_ok(ip):
    with _FAILS_LOCK:
        _FAILS.pop(ip, None)


def is_local(ip):
    """Rete di casa, questo computer o Tailscale / home network, this machine or Tailscale."""
    try:
        a = ipaddress.ip_address(ip.split("%")[0])
    except ValueError:
        return False
    if getattr(a, "ipv4_mapped", None):
        a = a.ipv4_mapped
    return a.is_private or a.is_loopback or a.is_link_local or (a.version == 4 and a in ipaddress.ip_network("100.64.0.0/10"))


def setup_allowed(handler):
    """Prima configurazione (senza password): solo dalla rete di casa.
    First setup (no password yet): only from the home network."""
    return first_run() and is_local(handler.client_address[0])


def is_logged_in(handler):
    if not page_password():
        return True
    # letto a mano: i cookie di altri servizi sullo stesso indirizzo (stesso IP, altra porta) non devono disturbare
    # parsed by hand: cookies of other services on the same address (same IP, other port) must not get in the way
    want = session_token().encode()
    for part in (handler.headers.get("Cookie") or "").split(";"):
        k, _, v = part.strip().partition("=")
        if k == "hommet" and hmac.compare_digest(v.encode("utf-8", "replace"), want):
            return True
    return False


class Handler(BaseHTTPRequestHandler):
    server_version = "Hommet"
    timeout = 60  # chiude le connessioni lasciate aperte (es. telefono uscito dal Wi-Fi) / drops abandoned connections

    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype, cache="no-store", cookie=None, etag=None):
        self.send_response(code)
        if etag:
            self.send_header("ETag", etag)
        self.send_header("Content-Type", ctype)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code, obj, cookie=None):
        self._send(code, json.dumps(obj).encode(), "application/json", cookie=cookie)

    def _denied(self):
        """Risponde e ritorna True se chi chiede non può entrare / replies and returns True if not allowed."""
        if is_logged_in(self) or setup_allowed(self):
            return False
        if first_run():
            self._json(403, {"errore": L("La prima configurazione si può fare solo dalla rete di casa.",
                                         "First setup can only be done from your home network.")})
        else:
            self._json(401, {"login": True})
        return True

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path == "/health":  # per Docker e Uptime Kuma / for Docker and Uptime Kuma
            return self._send(200, b"ok", "text/plain")
        if path.startswith("/api/") and self._denied():
            return
        if path == "/api/config":
            return self._json(200, config_view())
        if path == "/api/dati":
            return self._json(200, build_payload())
        if path == "/":
            path = "/index.html"
        full = os.path.normpath(os.path.join(STATIC_DIR, path.lstrip("/")))
        if not full.startswith(STATIC_DIR + os.sep) or not os.path.isfile(full):
            return self._send(404, b"non trovato", "text/plain")
        ext = os.path.splitext(full)[1]
        st = os.stat(full)
        etag = f'"{VERSION}-{int(st.st_mtime)}-{st.st_size}"'
        # caratteri e immagini: una settimana; pagina, js e css: ricontrollati ma senza riscaricarli se uguali
        # fonts and images: one week; page, js and css: revalidated, not downloaded again if unchanged
        cache = "public, max-age=604800" if ext in (".ttf", ".woff2", ".png", ".svg") else "no-cache"
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache)
            self.end_headers()
            return
        with open(full, "rb") as f:
            body = f.read()
        self._send(200, body, MIME.get(ext, "application/octet-stream"), cache, etag=etag)

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if self.headers.get("X-Hommet") != "1":  # blocca richieste da altri siti
            return self._send(403, b"vietato", "text/plain")
        try:
            n = max(0, min(int(self.headers.get("Content-Length") or 0), 1 << 20))
            body = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            body = {}
        if not isinstance(body, dict):
            body = {}
        if path == "/api/login":
            ip = self.client_address[0]
            if login_blocked(ip):
                time.sleep(1.5)
                return self._json(429, {"ok": False, "bloccato": True})
            pw = page_password()
            if pw and hmac.compare_digest(str(body.get("password", "")).encode(), pw.encode()):
                login_ok(ip)
                return self._json(200, {"ok": True},
                                  cookie=f"hommet={session_token()}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict")
            login_failed(ip)
            time.sleep(1.5)  # rallenta chi prova a indovinare
            return self._json(401, {"ok": False})
        if self._denied():
            return
        try:
            if path == "/api/config":
                save_config(body)
                return self._json(200, {"ok": True})
            if path == "/api/backup":
                return self._json(200, make_backup(body, self.client_address[0]))
            if path == "/api/ripristina":
                _TL.lang = "en" if body.get("lingua") == "en" else "it" if body.get("lingua") == "it" else LANG
                return self._json(200, {"ok": True, "mancano": restore_backup(body)})
            if path == "/api/prova":
                _TL.lang = "en" if body.get("lingua") == "en" else "it" if body.get("lingua") == "it" else LANG
                try:
                    msg = test_service(str(body.get("servizio")), body.get("impostazioni") or {}, body.get("segreti") or {})
                    return self._json(200, {"ok": True, "msg": msg})
                except Exception as e:
                    return self._json(200, {"ok": False, "msg": short_err(e)})
            if path == "/api/accendi":
                wake(body.get("id"))
                threading.Timer(20, lambda: _wake.get("dispositivi") and _wake["dispositivi"].set()).start()
                return self._json(200, {"ok": True})
            if path == "/api/spegni":
                shutdown(body.get("id"))
                threading.Timer(30, lambda: _wake.get("dispositivi") and _wake["dispositivi"].set()).start()
                return self._json(200, {"ok": True})
            if path == "/api/chiave_ssh":
                return self._json(200, {"chiave": ssh_public_key()})
            if path == "/api/riavvia":
                restart_app(body.get("app"))
                return self._json(200, {"ok": True})
            if path == "/api/disposizione":
                lay = body.get("disposizione")
                if not isinstance(lay, list):
                    raise ValueError("disposizione non valida")
                _write_json(LAYOUT_FILE, clean_layout(lay))
                return self._json(200, {"ok": True})
            if path == "/api/tema":  # cambio tema al volo, senza riavvio / switch theme live, no restart
                t = body.get("tema")
                if t not in THEMES:
                    raise ValueError("tema non valido")
                CFG["tema"] = t
                _write_json(CFG_FILE, _remap(CFG, KEYS_IT_EN))
                return self._json(200, {"ok": True})
            if path == "/api/aggiorna":
                for ev in _wake.values():
                    ev.set()
                return self._json(200, {"ok": True})
        except Exception as e:
            return self._json(400, {"ok": False, "errore": str(e)})
        self._send(404, b"non trovato", "text/plain")


def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    log(L(f"Hommet avviato sulla porta {PORT}", f"Hommet started on port {PORT}"))
    if not SEC:
        log(L("nessun segreto salvato: i servizi che richiedono chiavi non funzioneranno", "no secrets saved yet: services that need keys won't work"))
    if not CFG:
        log(L("Prima configurazione: apri la pagina nel browser", "First setup: open the page in your browser"))
    act = set(active_widgets())
    needs = {"kuma": "svc" in act, "adguard": bool(CFG.get("adguard")), "truenas": "nas" in act, "dispositivi": "dev" in act,
             "scrutiny": bool(CFG.get("scrutiny", {}).get("url")), "paperless": "doc" in act,
             "calendario": "cal" in act, "rss": "rss" in act, "hetzner": bool(secret("hetzner_token")),
             "pihole": bool(CFG.get("pihole")), "proxmox": "pve" in act, "homeassistant": "ha" in act,
             "custom": bool(CFG.get("custom")),
             "versione": CFG.get("controlla_aggiornamenti", True) is not False and not os.environ.get("HOMMET_NO_UPDATE_CHECK")}
    for name, fn, every in JOBS:
        if not needs.get(name, True):
            continue  # servizio non configurato: niente richieste inutili
        threading.Thread(target=run_job, args=(name, fn, every), daemon=True).start()
    if page_password():
        log(L("Pagina protetta da password", "Page protected by password"))
    else:
        log(L("ATTENZIONE: pagina SENZA password (impostala dall'ingranaggio ⚙ o con HOMMET_PASSWORD)", "WARNING: page has NO password (set one from the ⚙ gear or with HOMMET_PASSWORD)"))
    threading.Thread(target=saver, daemon=True).start()

    def _stop(*_):
        save_state(force=True)
        os._exit(0)

    signal.signal(signal.SIGTERM, _stop)
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    try:
        srv.serve_forever()
    finally:
        save_state(force=True)


if __name__ == "__main__":
    main()

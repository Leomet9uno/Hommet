#!/usr/bin/env python3
"""Hommet health agent / agente "salute" di Hommet.

EN: tiny program (~8 MB RAM) for a second Raspberry Pi or Linux box: answers on
port 9101 with temperature, RAM, disk space and power status. Reads no personal files.
IT: programmino minuscolo (circa 8 MB di RAM) da installare su un secondo Raspberry Pi
o computer Linux: risponde sulla porta 9101 con temperatura, RAM, spazio su disco e
stato dell'alimentazione. Non legge né scrive nessun file personale.
"""
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer


def info():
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
    try:
        st = os.statvfs("/")
        out["sd_tot_gb"] = round(st.f_blocks * st.f_frsize / 1e9, 1)
        out["sd_libera_gb"] = round(st.f_bavail * st.f_frsize / 1e9, 1)
    except Exception:
        pass
    try:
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


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps(info()).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", 9101), H).serve_forever()

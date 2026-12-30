"""LabLoan back-end (Flask) untuk dites bersama front-end.

Data disimpan di dictionary Python (tanpa database, sesuai ketentuan mata kuliah),
jadi akan kembali ke data awal setiap server di-restart.
Front-end ada di folder ../frontend dan otomatis memakai API ini kalau /api/health bisa diakses.
Jalankan dari folder backend:  python app.py
"""
from copy import deepcopy
from datetime import date
from pathlib import Path
from threading import RLock

from flask import Flask, jsonify, request, send_from_directory

# Folder front-end berada di sebelah folder backend: tugas 12 awan full/frontend
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")
lock = RLock()

SEED = {
    "users": {
        "U001": {"id": "U001", "nama": "Alya Putri", "nim": "1200001", "email": "alya@example.com", "role": "mahasiswa"},
        "U002": {"id": "U002", "nama": "Bima Santoso", "nim": "1200002", "email": "bima@example.com", "role": "mahasiswa"},
        "U003": {"id": "U003", "nama": "Citra Lestari", "nim": "1200003", "email": "citra@example.com", "role": "mahasiswa"},
    },
    "items": {
        "B001": {"id": "B001", "nama": "Arduino Uno", "kategori": "Elektronika", "stok": 5, "kondisi": "Baik"},
        "B002": {"id": "B002", "nama": "Multimeter Digital", "kategori": "Alat Ukur", "stok": 5, "kondisi": "Baik"},
        "B003": {"id": "B003", "nama": "Kabel Jumper (1 set)", "kategori": "Elektronika", "stok": 12, "kondisi": "Baik"},
        "B004": {"id": "B004", "nama": "Breadboard", "kategori": "Elektronika", "stok": 8, "kondisi": "Baik"},
        "B005": {"id": "B005", "nama": "Solder Listrik", "kategori": "Peralatan", "stok": 0, "kondisi": "Rusak"},
    },
    "loans": {
        "P001": {"id": "P001", "user_id": "U001", "item_id": "B001", "jumlah": 2, "tanggal_pinjam": "2026-12-14",
                 "tanggal_kembali": "2026-12-21", "status": "Dipinjam"},
        "P002": {"id": "P002", "user_id": "U002", "item_id": "B002", "jumlah": 1, "tanggal_pinjam": "2026-12-10",
                 "tanggal_kembali": "2026-12-12", "status": "Dikembalikan"},
    },
}
PREFIX = {"users": "U", "items": "B", "loans": "P"}
data = deepcopy(SEED)


def error(msg, code=400):
    return jsonify(error=msg), code


def next_id(entity):
    nums = [int(k[1:]) for k in data[entity] if k[1:].isdigit()]
    return f"{PREFIX[entity]}{(max(nums) if nums else 0) + 1:03d}"


@app.get("/")
def home():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/api/health")
def health():
    return jsonify(status="ok", backend="flask")


@app.post("/api/reset")
def reset():
    global data
    with lock:
        data = deepcopy(SEED)
    return jsonify(ok=True)


@app.route("/api/<entity>", methods=["GET", "POST"])
@app.route("/api/<entity>/<id>", methods=["GET", "PUT", "DELETE"])
def crud(entity, id=None):
    if entity not in data:
        return error("Entitas tidak ditemukan.", 404)
    with lock:
        users, items, loans = data["users"], data["items"], data["loans"]
        store = data[entity]
        old = store.get(id) if id else None
        if id and old is None:
            return error("Data tidak ditemukan.", 404)

        if request.method == "GET":
            return jsonify(old if id else list(store.values()))

        if request.method == "DELETE":
            if entity == "users" and any(l["user_id"] == id for l in loans.values()):
                return error("Pengguna masih tercatat di transaksi, tidak bisa dihapus.", 409)
            if entity == "items" and any(l["item_id"] == id for l in loans.values()):
                return error("Barang masih tercatat di transaksi, tidak bisa dihapus.", 409)
            if entity == "loans" and old["status"] == "Dipinjam" and old["item_id"] in items:
                items[old["item_id"]]["stok"] += old["jumlah"]
            del store[id]
            return jsonify(ok=True)

        p = request.get_json(silent=True)
        if not isinstance(p, dict):
            return error("Format JSON tidak valid.")
        key = id or next_id(entity)
        try:
            if entity == "users":
                r = {k: str(p[k]).strip() for k in ("nama", "nim", "email")}
                r["role"] = "mahasiswa"
                if not r["nama"] or not r["nim"] or "@" not in r["email"]:
                    raise ValueError("Data pengguna tidak valid.")
                if any(u["nim"] == r["nim"] and u["id"] != key for u in users.values()):
                    raise ValueError("NIM sudah terdaftar.")
            elif entity == "items":
                r = {k: str(p[k]).strip() for k in ("nama", "kategori", "kondisi")}
                r["stok"] = int(p["stok"])
                if r["stok"] < 0 or not r["nama"] or not r["kategori"]:
                    raise ValueError("Data barang tidak valid. Stok tidak boleh negatif.")
            else:
                merged = {**(old or {}), **p}
                r = {k: merged[k] for k in ("user_id", "item_id", "jumlah", "tanggal_pinjam", "tanggal_kembali")}
                r["status"] = merged.get("status", "Dipinjam")
                r["jumlah"] = int(r["jumlah"])
                if r["user_id"] not in users or r["item_id"] not in items or r["jumlah"] <= 0 \
                        or r["status"] not in ("Dipinjam", "Dikembalikan"):
                    raise ValueError("Data transaksi tidak valid.")
                if not old and r["status"] != "Dipinjam":
                    raise ValueError("Transaksi baru harus berstatus Dipinjam.")
                if date.fromisoformat(r["tanggal_kembali"]) < date.fromisoformat(r["tanggal_pinjam"]):
                    raise ValueError("Tanggal kembali tidak boleh sebelum tanggal pinjam.")
                item = items[r["item_id"]]
                same = old and old["status"] == "Dipinjam" and old["item_id"] == r["item_id"]
                available = item["stok"] + (old["jumlah"] if same else 0)
                if r["status"] == "Dipinjam" and r["jumlah"] > available:
                    return error(f"Stok tidak cukup. Sisa stok {item['nama']}: {available}.", 409)
                if old and old["status"] == "Dipinjam" and old["item_id"] in items:
                    items[old["item_id"]]["stok"] += old["jumlah"]
                if r["status"] == "Dipinjam":
                    item["stok"] -= r["jumlah"]
        except (KeyError, TypeError):
            return error("Data belum lengkap.")
        except ValueError as e:
            msg = str(e)
            return error("Angka atau tanggal tidak valid." if "invalid" in msg else msg)
        r["id"] = key
        store[key] = r
        return jsonify(r), (200 if id else 201)


if __name__ == "__main__":
    print("LabLoan berjalan di http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=False)

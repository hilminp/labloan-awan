# LabLoan (Tugas 12 - PaaS Vercel)

Kelompok TULT, IF-48-REG03. Aplikasi peminjaman barang laboratorium (entitas: pengguna, barang, peminjaman), tanpa database.

```
tugas 12 awan/
├── frontend/             yang di-deploy ke Vercel
│   ├── index.html
│   ├── style.css         warna #172B4D / #2563EB, font Inter
│   ├── app.js            routing halaman, CRUD, validasi stok
│   ├── data.js           data awal + profil anggota (halaman Profil Tim)
│   └── vercel.json       clean URL + header keamanan dasar
├── backend/              back-end Flask (untuk dijalankan di laptop/EC2)
│   ├── app.py            API CRUD + menyajikan halaman dari folder frontend
│   ├── requirements.txt
│   └── test_app.py       tes otomatis API
└── README.md
```

## Dua mode front-end

Saat halaman dibuka, `app.js` mengecek `/api/health`.

- Ada back-end Flask: sidebar menampilkan "Terhubung ke back-end Flask" dan semua data lewat HTTP API.
- Tidak ada back-end (di Vercel): sidebar menampilkan "Mode demo (data di browser)". Aturan bisnisnya sama, data awal dari `data.js`, perubahan disimpan di localStorage. Ini normal.

## Deploy ke Vercel

1. Push seluruh folder ini ke GitHub (repo `hilminp/labloan-awan`).
2. Di vercel.com: Add New... > Project > pilih `labloan-awan` > Import.
3. **Root Directory: klik Edit, pilih `frontend`.**
4. Framework Preset: Other. Build command dan output directory dibiarkan kosong.
5. Deploy. Setiap `git push` ke `main` otomatis membuat production deployment baru.

## Menjalankan lengkap di laptop (Windows)

```
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Buka http://127.0.0.1:5000. Berhenti dengan Ctrl + C.
Kalau `activate` ditolak PowerShell: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
Tes otomatis (dari folder `backend`): `python -m unittest -v`

## API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/api/health` | Cek server hidup |
| GET, POST | `/api/users`, `/api/items`, `/api/loans` | Lihat semua / tambah data |
| GET, PUT, DELETE | `/api/<entitas>/<id>` | Lihat satu / ubah / hapus data |
| POST | `/api/reset` | Kembalikan data ke kondisi awal |

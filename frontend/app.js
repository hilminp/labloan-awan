// LabLoan front-end.
// Dua mode:
//  - "api"   : kalau back-end Flask (app.py) menjawab /api/health, semua data diambil dan disimpan lewat HTTP API.
//  - "local" : kalau tidak ada back-end (misalnya saat di-deploy statis di Vercel), CRUD dan validasi
//              dijalankan di browser dengan aturan yang sama, data disimpan di localStorage.

const STORAGE_KEY = "labloan-demo-v1";
const PAGES = {
  dashboard: { title: "Dashboard", sub: "Ringkasan inventaris dan peminjaman laboratorium." },
  users: { title: "Data Pengguna", sub: "Tambah, lihat, ubah, dan hapus data peminjam." },
  items: { title: "Inventaris Barang", sub: "Data alat laboratorium beserta stoknya." },
  loans: { title: "Transaksi Peminjaman", sub: "Catat peminjaman dan pengembalian barang." },
  tim: { title: "Profil Tim", sub: "Anggota Kelompok TULT yang mengerjakan LabLoan." }
};
const PREFIX = { users: "U", items: "B", loans: "P" };

const FIELDS = {
  users: [["nama", "Nama lengkap"], ["nim", "NIM"], ["email", "Email", "email"]],
  items: [["nama", "Nama barang"], ["kategori", "Kategori"], ["stok", "Stok", "number"], ["kondisi", "Kondisi", ["Baik", "Rusak"]]],
  loans: [["user_id", "Peminjam", "users"], ["item_id", "Barang", "items"], ["jumlah", "Jumlah", "number"],
          ["tanggal_pinjam", "Tanggal pinjam", "date"], ["tanggal_kembali", "Tanggal kembali", "date"]]
};

let page = location.hash.slice(1) || "dashboard";
let edit = null;
let db = loadDb();
let MODE = "local";

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- penyimpanan
function loadDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.users && saved.items && saved.loans) return saved;
  } catch (e) { /* localStorage tidak tersedia: pakai data awal */ }
  return structuredClone(SEED_DATA);
}
function saveDb() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch (e) { /* abaikan */ }
}
function newId(entity) {
  const nums = db[entity].map((r) => parseInt(r.id.slice(1), 10)).filter(Number.isFinite);
  return PREFIX[entity] + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, "0");
}

// ---------------------------------------------------------------- aturan bisnis (sama dengan app.py)
function saveRecord(entity, input, old) {
  const id = old ? old.id : newId(entity);
  let r;
  if (entity === "users") {
    r = { nama: input.nama.trim(), nim: input.nim.trim(), email: input.email.trim(), role: "mahasiswa" };
    if (!r.nama || !r.nim || !r.email.includes("@")) throw new Error("Data pengguna tidak valid.");
    if (db.users.some((u) => u.nim === r.nim && u.id !== id)) throw new Error("NIM sudah terdaftar.");
  } else if (entity === "items") {
    r = { nama: input.nama.trim(), kategori: input.kategori.trim(), stok: parseInt(input.stok, 10), kondisi: input.kondisi };
    if (!r.nama || !r.kategori || !(r.stok >= 0)) throw new Error("Data barang tidak valid. Stok tidak boleh negatif.");
  } else {
    r = { ...(old || {}), ...input };
    r = { user_id: r.user_id, item_id: r.item_id, jumlah: parseInt(r.jumlah, 10), tanggal_pinjam: r.tanggal_pinjam,
          tanggal_kembali: r.tanggal_kembali, status: r.status || "Dipinjam" };
    const item = db.items.find((x) => x.id === r.item_id);
    if (!db.users.some((u) => u.id === r.user_id) || !item || !(r.jumlah > 0)) throw new Error("Data transaksi tidak valid.");
    if (r.tanggal_kembali < r.tanggal_pinjam) throw new Error("Tanggal kembali tidak boleh sebelum tanggal pinjam.");
    const oldItem = old && db.items.find((x) => x.id === old.item_id);
    const available = item.stok + (old && old.status === "Dipinjam" && old.item_id === r.item_id ? old.jumlah : 0);
    if (r.status === "Dipinjam" && r.jumlah > available) throw new Error(`Stok tidak cukup. Sisa stok ${item.nama}: ${available}.`);
    if (old && old.status === "Dipinjam" && oldItem) oldItem.stok += old.jumlah;
    if (r.status === "Dipinjam") item.stok -= r.jumlah;
  }
  r.id = id;
  const list = db[entity];
  const idx = list.findIndex((x) => x.id === id);
  if (idx >= 0) list[idx] = r; else list.push(r);
  saveDb();
}

function deleteRecord(entity, rec) {
  if (entity === "users" && db.loans.some((l) => l.user_id === rec.id)) throw new Error("Pengguna masih tercatat di transaksi, tidak bisa dihapus.");
  if (entity === "items" && db.loans.some((l) => l.item_id === rec.id)) throw new Error("Barang masih tercatat di transaksi, tidak bisa dihapus.");
  if (entity === "loans" && rec.status === "Dipinjam") {
    const item = db.items.find((x) => x.id === rec.item_id);
    if (item) item.stok += rec.jumlah;
  }
  db[entity] = db[entity].filter((x) => x.id !== rec.id);
  saveDb();
}

// ---------------------------------------------------------------- mode API (back-end Flask)
async function api(path, method = "GET", body) {
  const res = await fetch("/api/" + path, {
    method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {})
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Server error (${res.status}).`);
  return json;
}
async function detectBackend() {
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    const json = res.ok ? await res.json() : null;
    if (json && json.status === "ok") MODE = "api";
  } catch (e) { /* tidak ada back-end: tetap mode local */ }
}
async function reloadFromApi() {
  for (const k of ["users", "items", "loans"]) db[k] = await api(k);
}
async function doSave(entity, input, old) {
  if (MODE !== "api") return saveRecord(entity, input, old);
  const body = entity === "loans" ? { ...input, status: input.status || old?.status || "Dipinjam" } : input;
  await api(entity + (old ? "/" + old.id : ""), old ? "PUT" : "POST", body);
  await reloadFromApi();
}
async function doDelete(entity, rec) {
  if (MODE !== "api") return deleteRecord(entity, rec);
  await api(`${entity}/${rec.id}`, "DELETE");
  await reloadFromApi();
}
async function doReset() {
  if (MODE === "api") { await api("reset", "POST"); await reloadFromApi(); }
  else { db = structuredClone(SEED_DATA); saveDb(); }
}

// ---------------------------------------------------------------- tampilan
function field([key, label, type]) {
  const value = edit?.[key] ?? (type === "date" ? today() : "");
  const options = Array.isArray(type) ? type.map((x) => ({ id: x, nama: x })) : db[type];
  if (options) {
    return `<label>${label}<select name="${key}" required>${options.map((o) =>
      `<option value="${esc(o.id)}" ${value === o.id ? "selected" : ""}>${esc(o.nama)}${type === "items" ? ` (stok ${o.stok})` : ""}</option>`).join("")}</select></label>`;
  }
  const extra = type === "number" ? `min="${key === "jumlah" ? 1 : 0}" step="1"` : "";
  return `<label>${label}<input required name="${key}" type="${type || "text"}" value="${esc(value)}" ${extra}></label>`;
}

function statusPill(v) {
  const cls = v === "Dipinjam" ? "warn" : v === "Rusak" ? "bad" : "ok";
  return `<span class="pill ${cls}">${esc(v)}</span>`;
}

function table(entity, rows, actions = true) {
  const cols = entity === "users" ? ["ID", "Nama", "NIM", "Email"]
    : entity === "items" ? ["ID", "Nama barang", "Kategori", "Stok", "Kondisi"]
    : ["ID", "Peminjam", "Barang", "Jumlah", "Tgl pinjam", "Tgl kembali", "Status"];
  const body = rows.map((r) => {
    let vals;
    if (entity === "users") vals = [r.id, r.nama, r.nim, r.email].map(esc);
    else if (entity === "items") vals = [esc(r.id), esc(r.nama), esc(r.kategori), esc(r.stok), statusPill(r.kondisi)];
    else {
      const u = db.users.find((x) => x.id === r.user_id);
      const it = db.items.find((x) => x.id === r.item_id);
      vals = [esc(r.id), u ? `${esc(u.nama)}<br><span class="muted small">${esc(u.nim)}</span>` : "-", esc(it?.nama ?? "-"),
              esc(r.jumlah), esc(r.tanggal_pinjam), esc(r.tanggal_kembali), statusPill(r.status)];
    }
    const act = actions ? `<td class="actions">${entity === "loans" && r.status === "Dipinjam"
      ? `<button data-act="return" data-id="${esc(r.id)}">Kembalikan</button>` : ""}<button class="secondary" data-act="edit" data-id="${esc(r.id)}">Ubah</button><button class="danger" data-act="delete" data-id="${esc(r.id)}">Hapus</button></td>` : "";
    return `<tr>${vals.map((v) => `<td>${v}</td>`).join("")}${act}</tr>`;
  }).join("") || `<tr><td colspan="8" class="empty">Belum ada data.</td></tr>`;
  return `<div class="table-wrap"><table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}${actions ? "<th>Aksi</th>" : ""}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function initials(name) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

function renderTeam() {
  const cards = TEAM.anggota.map((m) => `
    <article class="member">
      <div class="member-head">
        <span class="member-avatar">${esc(initials(m.nama))}</span>
        <div>
          <h3>${esc(m.nama)}</h3>
          <p class="muted">NIM ${esc(m.nim)}</p>
        </div>
      </div>
      <span class="role">${esc(m.peran)}</span>
      <h4>Kontribusi di LabLoan</h4>
      <ul>${m.kontribusi.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>
      <div class="tags">${m.keahlian.map((k) => `<span>${esc(k)}</span>`).join("")}</div>
    </article>`).join("");
  return `
    <article class="team-hero">
      <div>
        <p class="eyebrow light">Kelompok ${esc(TEAM.kelompok)} &middot; ${esc(TEAM.kelas)}</p>
        <h3>Tim di balik LabLoan</h3>
        <p>${esc(TEAM.mataKuliah)}<br>${esc(TEAM.kampus)}</p>
      </div>
      <div class="hero-stats">
        <div><strong>${TEAM.anggota.length}</strong><span>anggota</span></div>
        <div><strong>3</strong><span>entitas CRUD</span></div>
      </div>
    </article>
    <div class="members">${cards}</div>`;
}

function render() {
  if (!PAGES[page]) page = "dashboard";
  $("nav").innerHTML = Object.entries(PAGES).map(([k, v]) =>
    `<button class="${page === k ? "active" : ""}" data-page="${k}">${v.title}</button>`).join("");
  $("title").textContent = PAGES[page].title;
  $("subtitle").textContent = PAGES[page].sub;
  $("mode").textContent = MODE === "api" ? "Terhubung ke back-end Flask" : "Mode demo (data di browser)";

  if (page === "tim") { $("content").innerHTML = renderTeam(); return; }
  if (page === "dashboard") {
    const dipinjam = db.loans.filter((x) => x.status === "Dipinjam").reduce((a, b) => a + b.jumlah, 0);
    const stats = [["Total Pengguna", db.users.length, "users"], ["Total Barang", db.items.length, "items"],
                   ["Total Transaksi", db.loans.length, "loans"], ["Sedang Dipinjam", dipinjam, "loans"]];
    $("content").innerHTML = `<div class="cards">${stats.map(([l, v, p]) =>
      `<button class="card" data-page="${p}"><span>${l}</span><strong>${v}</strong></button>`).join("")}</div>
      <article><div class="toolbar"><h3>Transaksi Terbaru</h3><button class="secondary" data-page="loans">Lihat semua</button></div>
      ${table("loans", db.loans.slice(-5).reverse(), false)}</article>`;
    return;
  }
  const formTitle = edit ? `Ubah data ${esc(edit.id)}` : page === "loans" ? "Peminjaman Baru" : "Tambah Data";
  $("content").innerHTML = `
    <article><h3>${formTitle}</h3>
      <form id="form">${FIELDS[page].map(field).join("")}
        <div class="form-actions"><button>Simpan</button><button type="button" class="secondary" data-act="cancel">Batal</button></div>
      </form></article>
    <article><div class="toolbar"><h3>Daftar ${PAGES[page].title}</h3><input id="search" placeholder="Cari data..." aria-label="Cari"></div>
      <div id="rows">${table(page, db[page])}</div></article>`;
  $("search").oninput = (e) => {
    const q = e.target.value.toLowerCase();
    $("rows").innerHTML = table(page, db[page].filter((r) => JSON.stringify(r).toLowerCase().includes(q)));
  };
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await doSave(page, Object.fromEntries(new FormData(e.target)), edit);
      notify(edit ? "Data berhasil diubah." : "Data berhasil disimpan.", true);
      edit = null;
      render();
    } catch (err) { notify(err.message); }
  };
}

function notify(text, ok = false) {
  const el = $("message");
  el.textContent = text;
  el.className = text ? (ok ? "ok" : "err") : "";
  clearTimeout(notify.t);
  if (text) notify.t = setTimeout(() => { el.textContent = ""; el.className = ""; }, 4000);
}

document.body.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  try {
    if (b.dataset.page) {
      page = b.dataset.page; location.hash = page; edit = null; notify(""); render(); window.scrollTo(0, 0);
      return;
    }
    const act = b.dataset.act;
    if (act === "reset") {
      if (confirm("Kembalikan semua data ke kondisi awal?")) { await doReset(); edit = null; render(); notify("Data dikembalikan ke kondisi awal.", true); }
      return;
    }
    if (!act) return;
    const rec = db[page]?.find((x) => x.id === b.dataset.id);
    if (act === "edit") { edit = rec; render(); window.scrollTo(0, 0); }
    else if (act === "cancel") { edit = null; render(); }
    else if (act === "delete" && confirm("Hapus data ini?")) { await doDelete(page, rec); edit = null; render(); notify("Data dihapus.", true); }
    else if (act === "return") { await doSave("loans", { status: "Dikembalikan" }, rec); render(); notify("Barang dikembalikan, stok bertambah.", true); }
  } catch (err) { notify(err.message); }
});

window.addEventListener("hashchange", () => { page = location.hash.slice(1) || "dashboard"; edit = null; render(); });

(async () => {
  await detectBackend();
  if (MODE === "api") {
    try { await reloadFromApi(); } catch (e) { MODE = "local"; notify("Back-end tidak bisa dihubungi, memakai data di browser."); }
  }
  render();
})();

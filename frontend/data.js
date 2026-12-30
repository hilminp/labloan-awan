// Data awal LabLoan (hardcoded JSON, tanpa database sesuai ketentuan mata kuliah).
// Perubahan dari pengguna disimpan di localStorage browser masing-masing,
// jadi data tidak dibagi antar pengunjung dan bisa dikembalikan dengan "Reset data demo".
const SEED_DATA = {
  users: [
    { id: "U001", nama: "Alya Putri", nim: "1200001", email: "alya@example.com", role: "mahasiswa" },
    { id: "U002", nama: "Bima Santoso", nim: "1200002", email: "bima@example.com", role: "mahasiswa" },
    { id: "U003", nama: "Citra Lestari", nim: "1200003", email: "citra@example.com", role: "mahasiswa" }
  ],
  items: [
    { id: "B001", nama: "Arduino Uno", kategori: "Elektronika", stok: 5, kondisi: "Baik" },
    { id: "B002", nama: "Multimeter Digital", kategori: "Alat Ukur", stok: 5, kondisi: "Baik" },
    { id: "B003", nama: "Kabel Jumper (1 set)", kategori: "Elektronika", stok: 12, kondisi: "Baik" },
    { id: "B004", nama: "Breadboard", kategori: "Elektronika", stok: 8, kondisi: "Baik" },
    { id: "B005", nama: "Solder Listrik", kategori: "Peralatan", stok: 0, kondisi: "Rusak" }
  ],
  loans: [
    { id: "P001", user_id: "U001", item_id: "B001", jumlah: 2, tanggal_pinjam: "2026-12-14", tanggal_kembali: "2026-12-21", status: "Dipinjam" },
    { id: "P002", user_id: "U002", item_id: "B002", jumlah: 1, tanggal_pinjam: "2026-12-10", tanggal_kembali: "2026-12-12", status: "Dikembalikan" }
  ]
};

// Profil anggota kelompok (halaman khusus Tugas 12).
const TEAM = {
  kelompok: "TULT",
  kelas: "IF-48-REG03",
  kampus: "Fakultas Informatika, Telkom University",
  mataKuliah: "CAK3EAB3 Komputasi Awan dan Terdistribusi",
  anggota: [
    {
      nama: "Muhammad Ridho Alfarrel",
      nim: "103012300162",
      peran: "Front-end & Back-end Developer",
      kontribusi: [
        "Membuat wireframe high-fidelity LabLoan",
        "Mengembangkan front-end dan back-end (Flask) LabLoan",
        "Mengunggah source code ke GitHub"
      ],
      keahlian: ["HTML", "CSS", "JavaScript", "Python Flask", "GitHub"]
    },
    {
      nama: "Hilmi Nayl Padlurrohman",
      nim: "103012300099",
      peran: "Cloud & Infrastructure",
      kontribusi: [
        "Konfigurasi AWS EC2 dan Bash script pengecekan server",
        "Analisis permasalahan dan perancangan arsitektur cloud",
        "Terminasi resource AWS setelah praktik"
      ],
      keahlian: ["AWS EC2", "Linux", "Bash", "Arsitektur Cloud"]
    }
  ]
};

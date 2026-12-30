import unittest
from app import app, SEED
import app as appmod
from copy import deepcopy


class LabLoanApiTest(unittest.TestCase):
    def setUp(self):
        appmod.data = deepcopy(SEED)
        self.c = app.test_client()

    def test_health_dan_halaman(self):
        self.assertEqual(self.c.get("/api/health").json["status"], "ok")
        self.assertEqual(self.c.get("/").status_code, 200)
        self.assertEqual(self.c.get("/app.js").status_code, 200)

    def test_crud_pengguna(self):
        r = self.c.post("/api/users", json={"nama": "Dedi", "nim": "1200004", "email": "dedi@example.com"})
        self.assertEqual(r.status_code, 201)
        uid = r.json["id"]
        self.assertEqual(self.c.put(f"/api/users/{uid}", json={"nama": "Dedi P", "nim": "1200004", "email": "d@example.com"}).json["nama"], "Dedi P")
        self.assertEqual(self.c.post("/api/users", json={"nama": "X", "nim": "1200004", "email": "x@example.com"}).status_code, 400)
        self.assertEqual(self.c.delete(f"/api/users/{uid}").status_code, 200)

    def test_pinjam_kembali_stok(self):
        base = {"user_id": "U002", "item_id": "B001", "tanggal_pinjam": "2026-12-30", "tanggal_kembali": "2026-12-31"}
        self.assertEqual(self.c.post("/api/loans", json={**base, "jumlah": 10}).status_code, 409)
        r = self.c.post("/api/loans", json={**base, "jumlah": 2})
        self.assertEqual(r.status_code, 201)
        self.assertEqual(self.c.get("/api/items/B001").json["stok"], 3)
        self.c.put(f"/api/loans/{r.json['id']}", json={"status": "Dikembalikan"})
        self.assertEqual(self.c.get("/api/items/B001").json["stok"], 5)

    def test_hapus_data_terkait(self):
        self.assertEqual(self.c.delete("/api/items/B001").status_code, 409)
        self.assertEqual(self.c.delete("/api/users/U001").status_code, 409)

    def test_reset(self):
        self.c.post("/api/users", json={"nama": "Dedi", "nim": "1200004", "email": "dedi@example.com"})
        self.c.post("/api/reset")
        self.assertEqual(len(self.c.get("/api/users").json), 3)


if __name__ == "__main__":
    unittest.main()

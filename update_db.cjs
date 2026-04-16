const Database = require('better-sqlite3');
const db = new Database('absensi.db');

try {
  const tableInfo = db.prepare("PRAGMA table_info(Users)").all();
  const hasMapel = tableInfo.some(col => col.name === 'mapel');
  if (!hasMapel) {
    db.exec(`
      PRAGMA foreign_keys=off;
      BEGIN TRANSACTION;
      CREATE TABLE Users_new (
        id_user INTEGER PRIMARY KEY AUTOINCREMENT,
        nama TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL,
        nip TEXT,
        status TEXT DEFAULT 'Aktif',
        mapel TEXT,
        kelas TEXT
      );
      INSERT INTO Users_new (id_user, nama, email, role, nip, status)
      SELECT id_user, nama, email, role, nip, status FROM Users;
      
      UPDATE Users_new SET role = 'kepala_sekolah' WHERE role = 'kepsek';
      UPDATE Users_new SET role = 'guru_kelas' WHERE role = 'guru';
      
      DROP TABLE Users;
      ALTER TABLE Users_new RENAME TO Users;
      COMMIT;
      PRAGMA foreign_keys=on;
    `);
    console.log("Users table migrated successfully.");
  }
} catch (e) {
  console.error("Migration error:", e);
}

db.exec(`
  CREATE TABLE IF NOT EXISTS Mapel (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kode_mapel TEXT UNIQUE NOT NULL,
    nama_mapel TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS Nilai_Siswa (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    siswa_id INTEGER NOT NULL,
    mapel_id INTEGER NOT NULL,
    semester TEXT NOT NULL,
    tahun_ajaran TEXT NOT NULL,
    nilai INTEGER DEFAULT 0,
    FOREIGN KEY(siswa_id) REFERENCES Siswa(id_siswa),
    FOREIGN KEY(mapel_id) REFERENCES Mapel(id),
    UNIQUE(siswa_id, mapel_id, semester, tahun_ajaran)
  );

  CREATE INDEX IF NOT EXISTS idx_nilai_siswa_id ON Nilai_Siswa(siswa_id);
  CREATE INDEX IF NOT EXISTS idx_nilai_mapel_id ON Nilai_Siswa(mapel_id);
  CREATE INDEX IF NOT EXISTS idx_nilai_semester ON Nilai_Siswa(semester);
  CREATE INDEX IF NOT EXISTS idx_nilai_tahun ON Nilai_Siswa(tahun_ajaran);
  CREATE INDEX IF NOT EXISTS idx_absensi_siswa ON Absensi(id_siswa);
  CREATE INDEX IF NOT EXISTS idx_absensi_kelas ON Absensi(id_kelas_tahun);
`);

const mapelCount = db.prepare("SELECT count(*) as count FROM Mapel").get();
if (mapelCount.count === 0) {
  const mapels = [
    { kode: 'PA', nama: 'Pendidikan Agama' },
    { kode: 'PPDK', nama: 'Pendidikan Pancasila dan Kewarganegaraan' },
    { kode: 'BI', nama: 'Bahasa Indonesia' },
    { kode: 'MU', nama: 'Matematika' },
    { kode: 'IPAS', nama: 'Ilmu Pengetahuan Alam dan Sosial' },
    { kode: 'RUPA', nama: 'Seni Rupa' },
    { kode: 'PJOK', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
    { kode: 'BING', nama: 'Bahasa Inggris' },
    { kode: 'PLBJ', nama: 'Pendidikan Lingkungan dan Budaya Jakarta' }
  ];
  
  const insertMapel = db.prepare("INSERT INTO Mapel (kode_mapel, nama_mapel) VALUES (?, ?)");
  for (const m of mapels) {
    insertMapel.run(m.kode, m.nama);
  }
  console.log("Mapel seeded.");
}
console.log("Database update complete.");

import express from "express";
import { createServer as createViteServer } from "vite";
import pkg from 'pg';
import path from "path";
import { fileURLToPath } from "url";
import { AsyncLocalStorage } from 'async_hooks';
import fs from "fs";
import multer from "multer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

const transactionClientStorage = new AsyncLocalStorage();

const db = {
  prepare: (sql) => {
    let paramIndex = 1;
    // Replace ? with $1, $2, etc.
    let pgSql = sql.replace(/\?/g, () => `$${paramIndex++}`);
    
    return {
      all: async (...params) => {
        const client = transactionClientStorage.getStore() || pool;
        const res = await client.query(pgSql, params);
        return res.rows;
      },
      get: async (...params) => {
        const client = transactionClientStorage.getStore() || pool;
        const res = await client.query(pgSql, params);
        return res.rows[0];
      },
      run: async (...params) => {
        const client = transactionClientStorage.getStore() || pool;
        let runSql = pgSql;
        if (runSql.trim().toUpperCase().startsWith('INSERT') && !runSql.includes('RETURNING')) {
          runSql += ' RETURNING *';
        }
        const res = await client.query(runSql, params);
        let lastInsertRowid = null;
        if (res.rows.length > 0) {
          const firstRow = res.rows[0];
          const keys = Object.keys(firstRow);
          const idKey = keys.find(k => k.startsWith('id'));
          if (idKey) {
            lastInsertRowid = firstRow[idKey];
          } else if (keys.length > 0) {
            lastInsertRowid = firstRow[keys[0]];
          }
        }
        return { lastInsertRowid, changes: res.rowCount };
      }
    };
  },
  exec: async (sql) => {
    const client = transactionClientStorage.getStore() || pool;
    await client.query(sql);
  },
  transaction: (fn) => {
    return async (...args) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        return await transactionClientStorage.run(client, async () => {
          const result = await fn(...args);
          await client.query('COMMIT');
          return result;
        });
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }
  }
};

async function startServer() {
  const app = express();
  
  // Setup multer for file uploads
  const uploadDir = path.join(process.cwd(), "uploads", "modul-ajar");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + '-' + file.originalname);
    }
  });

  const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
      if (file.mimetype === 'application/pdf') {
        cb(null, true);
      } else {
        cb(new Error('Hanya file PDF yang diperbolehkan'));
      }
    }
  });

  // Serve uploaded files
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  app.use(express.json());

  console.log("Initializing database...");
  try {
    // 1. Create tables if not exist
    await db.exec(`
      CREATE TABLE IF NOT EXISTS Tahun_Ajaran (
        id_tahun SERIAL PRIMARY KEY,
        tahun_ajaran TEXT NOT NULL,
        semester TEXT CHECK(semester IN ('Ganjil', 'Genap')) NOT NULL,
        status TEXT CHECK(status IN ('Aktif', 'Nonaktif')) DEFAULT 'Nonaktif',
        tanggal_mulai DATE,
        tanggal_selesai DATE
      );

      CREATE TABLE IF NOT EXISTS Users (
        id_user SERIAL PRIMARY KEY,
        nama TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL,
        nip TEXT,
        status TEXT DEFAULT 'Aktif',
        mapel TEXT,
        kelas TEXT
      );

      CREATE TABLE IF NOT EXISTS Settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );

      CREATE TABLE IF NOT EXISTS Kelas_Master (
        id_kelas_master SERIAL PRIMARY KEY,
        nama_kelas TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS Kelas_Tahun (
        id_kelas_tahun SERIAL PRIMARY KEY,
        id_kelas_master INTEGER,
        id_tahun INTEGER,
        wali_kelas INTEGER,
        FOREIGN KEY(id_kelas_master) REFERENCES Kelas_Master(id_kelas_master),
        FOREIGN KEY(id_tahun) REFERENCES Tahun_Ajaran(id_tahun),
        FOREIGN KEY(wali_kelas) REFERENCES Users(id_user)
      );

      CREATE TABLE IF NOT EXISTS Siswa (
        id_siswa SERIAL PRIMARY KEY,
        nama TEXT NOT NULL,
        nis TEXT UNIQUE NOT NULL,
        nisn TEXT UNIQUE,
        jenis_kelamin TEXT CHECK(jenis_kelamin IN ('L', 'P')),
        status TEXT DEFAULT 'Aktif'
      );

      CREATE TABLE IF NOT EXISTS Hari_Khusus (
        id_hari SERIAL PRIMARY KEY,
        tanggal DATE UNIQUE NOT NULL,
        tipe TEXT CHECK(tipe IN ('LU', 'HE', 'HBE')),
        keterangan TEXT
      );

      CREATE TABLE IF NOT EXISTS Siswa_Kelas_Tahun (
        id SERIAL PRIMARY KEY,
        id_siswa INTEGER,
        id_kelas_tahun INTEGER,
        FOREIGN KEY(id_siswa) REFERENCES Siswa(id_siswa),
        FOREIGN KEY(id_kelas_tahun) REFERENCES Kelas_Tahun(id_kelas_tahun)
      );

      CREATE TABLE IF NOT EXISTS Mapel (
        id SERIAL PRIMARY KEY,
        kode_mapel TEXT UNIQUE NOT NULL,
        nama_mapel TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS Jurnal_Harian (
        id SERIAL PRIMARY KEY,
        id_guru INTEGER,
        id_kelas_tahun INTEGER,
        id_mapel INTEGER,
        tanggal DATE,
        materi TEXT,
        tujuan TEXT,
        kegiatan TEXT,
        refleksi TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(id_guru) REFERENCES Users(id_user),
        FOREIGN KEY(id_kelas_tahun) REFERENCES Kelas_Tahun(id_kelas_tahun),
        FOREIGN KEY(id_mapel) REFERENCES Mapel(id)
      );

      CREATE TABLE IF NOT EXISTS Absensi (
        id_absensi SERIAL PRIMARY KEY,
        tanggal DATE NOT NULL,
        id_siswa INTEGER,
        id_kelas_tahun INTEGER,
        id_tahun INTEGER,
        semester TEXT,
        status TEXT CHECK(status IN ('Hadir', 'Sakit', 'Izin', 'Alpha')),
        FOREIGN KEY(id_siswa) REFERENCES Siswa(id_siswa),
        FOREIGN KEY(id_kelas_tahun) REFERENCES Kelas_Tahun(id_kelas_tahun),
        FOREIGN KEY(id_tahun) REFERENCES Tahun_Ajaran(id_tahun)
      );

      CREATE TABLE IF NOT EXISTS KKM (
        id SERIAL PRIMARY KEY,
        mapel_id INTEGER NOT NULL,
        kelas_tahun_id INTEGER NOT NULL,
        kkm_value INTEGER NOT NULL DEFAULT 75,
        FOREIGN KEY(mapel_id) REFERENCES Mapel(id),
        FOREIGN KEY(kelas_tahun_id) REFERENCES Kelas_Tahun(id_kelas_tahun),
        UNIQUE(mapel_id, kelas_tahun_id)
      );

      CREATE TABLE IF NOT EXISTS Capaian_Kompetensi (
        id SERIAL PRIMARY KEY,
        mapel_id INTEGER NOT NULL,
        deskripsi TEXT NOT NULL,
        FOREIGN KEY(mapel_id) REFERENCES Mapel(id)
      );

      CREATE TABLE IF NOT EXISTS Nilai_Siswa (
        id SERIAL PRIMARY KEY,
        siswa_id INTEGER NOT NULL,
        mapel_id INTEGER NOT NULL,
        semester TEXT NOT NULL,
        tahun_ajaran TEXT NOT NULL,
        nilai INTEGER DEFAULT 0,
        capaian_kompetensi TEXT DEFAULT '',
        FOREIGN KEY(siswa_id) REFERENCES Siswa(id_siswa),
        FOREIGN KEY(mapel_id) REFERENCES Mapel(id),
        UNIQUE(siswa_id, mapel_id, semester, tahun_ajaran)
      );

      CREATE TABLE IF NOT EXISTS Ekstrakurikuler (
        id SERIAL PRIMARY KEY,
        siswa_id INTEGER NOT NULL,
        semester TEXT NOT NULL,
        tahun_ajaran TEXT NOT NULL,
        kegiatan TEXT NOT NULL,
        predikat TEXT NOT NULL,
        keterangan TEXT,
        FOREIGN KEY(siswa_id) REFERENCES Siswa(id_siswa)
      );

      CREATE TABLE IF NOT EXISTS Deskripsi_Ekskul (
        id SERIAL PRIMARY KEY,
        kegiatan TEXT NOT NULL,
        deskripsi TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS Raport_Catatan (
        id SERIAL PRIMARY KEY,
        siswa_id INTEGER NOT NULL,
        semester TEXT NOT NULL,
        tahun_ajaran TEXT NOT NULL,
        catatan TEXT,
        keterangan_kenaikan TEXT,
        kokurikuler TEXT,
        FOREIGN KEY(siswa_id) REFERENCES Siswa(id_siswa),
        UNIQUE(siswa_id, semester, tahun_ajaran)
      );

      CREATE TABLE IF NOT EXISTS Template_Catatan (
        id SERIAL PRIMARY KEY,
        tipe TEXT CHECK(tipe IN ('Kokurikuler', 'Catatan_Wali_Kelas')) NOT NULL,
        deskripsi TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS Modul_Ajar (
        id SERIAL PRIMARY KEY,
        id_guru INTEGER,
        id_kelas_tahun INTEGER,
        id_mapel INTEGER,
        judul TEXT NOT NULL,
        deskripsi TEXT,
        file_url TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(id_guru) REFERENCES Users(id_user),
        FOREIGN KEY(id_kelas_tahun) REFERENCES Kelas_Tahun(id_kelas_tahun),
        FOREIGN KEY(id_mapel) REFERENCES Mapel(id)
      );
    `);

    // 2. Add columns if not exist
    const alterStatements = [
      "ALTER TABLE Nilai_Siswa ADD COLUMN IF NOT EXISTS capaian_kompetensi TEXT DEFAULT '';",
      "ALTER TABLE Users ADD COLUMN IF NOT EXISTS nip TEXT;",
      "ALTER TABLE Siswa ADD COLUMN IF NOT EXISTS nisn TEXT;",
      "ALTER TABLE Absensi ADD COLUMN IF NOT EXISTS semester TEXT;",
      "ALTER TABLE Absensi ADD COLUMN IF NOT EXISTS id_guru INTEGER;",
      "ALTER TABLE Absensi ADD COLUMN IF NOT EXISTS id_mapel INTEGER;",
      "ALTER TABLE Mapel ADD COLUMN IF NOT EXISTS kategori TEXT DEFAULT 'Wajib';",
      "ALTER TABLE Mapel ADD COLUMN IF NOT EXISTS fase TEXT DEFAULT 'Semua';",
      "ALTER TABLE Raport_Catatan ADD COLUMN IF NOT EXISTS kokurikuler TEXT;"
    ];
    for (const stmt of alterStatements) {
      await db.exec(stmt);
    }

    // 3. Seed initial data if empty
    const userCount = (await pool.query("SELECT count(*) as count FROM Users")).rows[0].count;
    console.log("User count:", userCount);
    if (parseInt(userCount) === 0) {
      console.log("Seeding initial users...");
      await pool.query("INSERT INTO Users (nama, email, role, nip) VALUES ($1, $2, $3, $4)", ["Admin System", "admin@school.id", "admin", "198001012005011001"]);
      await pool.query("INSERT INTO Users (nama, email, role, nip, kelas) VALUES ($1, $2, $3, $4, $5)", ["Budi Guru Kelas", "guru@school.id", "guru_kelas", "198502022010011002", "1A"]);
      await pool.query("INSERT INTO Users (nama, email, role, nip, mapel) VALUES ($1, $2, $3, $4, $5)", ["Siti Guru Agama", "agama@school.id", "guru_mapel", "198602022010011003", "Pendidikan Agama"]);
      await pool.query("INSERT INTO Users (nama, email, role, nip) VALUES ($1, $2, $3, $4)", ["Pak Kepsek", "kepsek@school.id", "kepala_sekolah", "197503031998011003"]);
      console.log("Users seeded successfully.");
    }
    console.log("Database initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize database:", error);
  }
  try {
    const mapelCount = await db.prepare("SELECT count(*) as count FROM Mapel").get() as { count: number };
    if (mapelCount.count === 0) {
      const mapels = [
        { kode: 'PA', nama: 'Pendidikan Agama' },
        { kode: 'PPDK', nama: 'Pendidikan Pancasila dan Kewarganegaraan' },
        { kode: 'BI', nama: 'Bahasa Indonesia' },
        { kode: 'MU', nama: 'Matematika Umum' },
        { kode: 'IPAS', nama: 'Ilmu Pengetahuan Alam dan Sosial' },
        { kode: 'RUPA', nama: 'Seni Rupa' },
        { kode: 'PJOK', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
        { kode: 'BING', nama: 'Bahasa Inggris' },
        { kode: 'PLBJ', nama: 'Pendidikan Lingkungan dan Budaya Jakarta' }
      ];
      const insertMapel = db.prepare("INSERT INTO Mapel (kode_mapel, nama_mapel) VALUES (?, ?)");
      for (const m of mapels) {
        await insertMapel.run(m.kode, m.nama);
      }
    }
    console.log("Database initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize database:", error);
  }

  // API Routes
  app.post("/api/login", async (req, res) => {
    const { email } = req.body;
    console.log("Login attempt for email:", email);
    try {
      const user = await db.prepare("SELECT * FROM Users WHERE email = ?").get(email) as any;
      console.log("User found:", user);
      if (user) {
        res.json(user);
      } else {
        console.log("User not found for email:", email);
        res.status(401).json({ error: "User not found" });
      }
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/tahun-ajaran", async (req, res) => {
    const years = await db.prepare("SELECT * FROM Tahun_Ajaran ORDER BY id_tahun DESC").all();
    res.json(years);
  });

  app.get("/api/tahun-ajaran/aktif", async (req, res) => {
    const year = await db.prepare("SELECT * FROM Tahun_Ajaran WHERE status = 'Aktif'").get();
    res.json(year);
  });

  app.post("/api/tahun-ajaran", async (req, res) => {
    const { tahun_ajaran, semester, status } = req.body;
    try {
      const transaction = db.transaction(async () => {
        // Get the most recent active year before we change it
        const previousYear = await db.prepare("SELECT id_tahun FROM Tahun_Ajaran WHERE status = 'Aktif' ORDER BY id_tahun DESC LIMIT 1").get() as any;
        
        if (status === 'Aktif') {
          await db.prepare("UPDATE Tahun_Ajaran SET status = 'Nonaktif'").run();
        }
        const result = await db.prepare("INSERT INTO Tahun_Ajaran (tahun_ajaran, semester, status) VALUES (?, ?, ?)")
          .run(tahun_ajaran, semester, status);
        const newYearId = result.lastInsertRowid;

        // Automatically migrate data from previous year if it exists
        if (previousYear && previousYear.id_tahun) {
          const oldKelasTahun = await db.prepare("SELECT * FROM Kelas_Tahun WHERE id_tahun = ?").all(previousYear.id_tahun) as any[];
          
          for (const oldKelas of oldKelasTahun) {
            // Insert new Kelas_Tahun for the new year
            const newKelasResult = await db.prepare("INSERT INTO Kelas_Tahun (id_kelas_master, id_tahun, wali_kelas) VALUES (?, ?, ?)")
              .run(oldKelas.id_kelas_master, newYearId, oldKelas.wali_kelas);
            const newKelasTahunId = newKelasResult.lastInsertRowid;

            // Migrate students for this class
            const oldSiswaKelas = await db.prepare("SELECT id_siswa FROM Siswa_Kelas_Tahun WHERE id_kelas_tahun = ?").all(oldKelas.id_kelas_tahun) as any[];
            for (const oldSiswa of oldSiswaKelas) {
              await db.prepare("INSERT INTO Siswa_Kelas_Tahun (id_siswa, id_kelas_tahun) VALUES (?, ?)")
                .run(oldSiswa.id_siswa, newKelasTahunId);
            }
          }
        }

        return newYearId;
      });
      const id = await transaction();
      res.json({ success: true, id_tahun: id });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/kelas", async (req, res) => {
    const yearId = req.query.yearId;
    let query = `
      SELECT kt.*, km.nama_kelas, u.nama as nama_wali_kelas, u.nip as nip_wali_kelas 
      FROM Kelas_Tahun kt
      JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
      LEFT JOIN Users u ON kt.wali_kelas = u.id_user
    `;
    if (yearId) {
      query += " WHERE kt.id_tahun = ?";
      res.json(await db.prepare(query).all(yearId));
    } else {
      res.json(await db.prepare(query).all());
    }
  });

  app.get("/api/siswa-kelas/:id_kelas_tahun", async (req, res) => {
    const { id_kelas_tahun } = req.params;
    const siswa = await db.prepare(`
      SELECT s.* 
      FROM Siswa s
      JOIN Siswa_Kelas_Tahun skt ON s.id_siswa = skt.id_siswa
      WHERE skt.id_kelas_tahun = ? AND s.status IN ('Aktif', 'Lulus')
    `).all(id_kelas_tahun);
    res.json(siswa);
  });

  app.get("/api/absensi/semester", async (req, res) => {
    const { kelas_tahun_id, semester, tahun_ajaran } = req.query;
    try {
      const absensi = await db.prepare(`
        SELECT a.id_siswa, a.status 
        FROM Absensi a
        JOIN Tahun_Ajaran ta ON a.id_tahun = ta.id_tahun
        WHERE a.id_kelas_tahun = ? AND a.semester = ? AND ta.tahun_ajaran = ? AND a.id_mapel IS NULL
      `).all(kelas_tahun_id, semester, tahun_ajaran);
      res.json(absensi);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/jurnal", async (req, res) => {
    const { id_kelas_tahun, bulan, tahun, id_mapel } = req.query;
    let query = `
      SELECT jh.*, u.nama as nama_guru, m.nama_mapel 
      FROM Jurnal_Harian jh
      JOIN Users u ON jh.id_guru = u.id_user
      LEFT JOIN Mapel m ON jh.id_mapel = m.id
      WHERE jh.id_kelas_tahun = ? 
        AND to_char(jh.tanggal::date, 'MM') = ? 
        AND to_char(jh.tanggal::date, 'YYYY') = ?
    `;
    let params: any[] = [id_kelas_tahun, String(bulan).padStart(2, '0'), String(tahun)];
    
    if (id_mapel) {
      query += " AND jh.id_mapel = ?";
      params.push(id_mapel);
    }
    
    query += " ORDER BY jh.tanggal ASC";
    const jurnal = await db.prepare(query).all(...params);
    res.json(jurnal);
  });

  app.post("/api/jurnal", async (req, res) => {
    const { id_guru, id_kelas_tahun, id_mapel, tanggal, materi, tujuan, kegiatan, refleksi } = req.body;
    try {
      // Check if exists
      let existingQuery = "SELECT id FROM Jurnal_Harian WHERE id_kelas_tahun = ? AND tanggal = ?";
      let existingParams: any[] = [id_kelas_tahun, tanggal];
      if (id_mapel) {
        existingQuery += " AND id_mapel = ?";
        existingParams.push(id_mapel);
      } else {
        existingQuery += " AND id_mapel IS NULL";
      }
      
      const existing = await db.prepare(existingQuery).get(...existingParams) as any;
      
      if (existing) {
        await db.prepare(`
          UPDATE Jurnal_Harian 
          SET materi = ?, tujuan = ?, kegiatan = ?, refleksi = ?, id_guru = ?
          WHERE id = ?
        `).run(materi, tujuan, kegiatan, refleksi, id_guru, existing.id);
      } else {
        await db.prepare(`
          INSERT INTO Jurnal_Harian (id_guru, id_kelas_tahun, id_mapel, tanggal, materi, tujuan, kegiatan, refleksi)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id_guru, id_kelas_tahun, id_mapel || null, tanggal, materi, tujuan, kegiatan, refleksi);
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- Modul Ajar Endpoints ---
  app.get("/api/modul-ajar", async (req, res) => {
    const { id_kelas_tahun, id_mapel } = req.query;
    let query = `
      SELECT ma.*, u.nama as nama_guru, m.nama_mapel 
      FROM Modul_Ajar ma
      JOIN Users u ON ma.id_guru = u.id_user
      LEFT JOIN Mapel m ON ma.id_mapel = m.id
      WHERE ma.id_kelas_tahun = ?
    `;
    let params: any[] = [id_kelas_tahun];
    
    if (id_mapel) {
      query += " AND ma.id_mapel = ?";
      params.push(id_mapel);
    }
    
    query += " ORDER BY ma.created_at DESC";
    try {
      const modul = await db.prepare(query).all(...params);
      res.json(modul);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/modul-ajar", upload.single('file'), async (req, res) => {
    const { id_guru, id_kelas_tahun, id_mapel, judul, deskripsi } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'File PDF wajib diupload' });
    }

    const file_url = `/uploads/modul-ajar/${file.filename}`;

    try {
      await db.prepare(`
        INSERT INTO Modul_Ajar (id_guru, id_kelas_tahun, id_mapel, judul, deskripsi, file_url)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id_guru, id_kelas_tahun, id_mapel || null, judul, deskripsi, file_url);
      
      res.json({ success: true, file_url });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/modul-ajar/:id", async (req, res) => {
    try {
      const modul = await db.prepare("SELECT file_url FROM Modul_Ajar WHERE id = ?").get(req.params.id) as any;
      if (modul && modul.file_url) {
        const filePath = path.join(process.cwd(), modul.file_url);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
      await db.prepare("DELETE FROM Modul_Ajar WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/jurnal/:id", async (req, res) => {
    const { tanggal, materi, tujuan, kegiatan, refleksi } = req.body;
    try {
      await db.prepare(`
        UPDATE Jurnal_Harian 
        SET tanggal = ?, materi = ?, tujuan = ?, kegiatan = ?, refleksi = ? 
        WHERE id = ?
      `).run(tanggal, materi, tujuan, kegiatan, refleksi, req.params.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/jurnal/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    try {
      await db.prepare("DELETE FROM Jurnal_Harian WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });


  app.get("/api/absensi", async (req, res) => {
    const { id_kelas_tahun, tanggal, id_mapel } = req.query;
    let query = "SELECT * FROM Absensi WHERE id_kelas_tahun = ? AND tanggal = ?";
    let params: any[] = [id_kelas_tahun, tanggal];
    
    if (id_mapel) {
      query += " AND id_mapel = ?";
      params.push(id_mapel);
    } else {
      query += " AND id_mapel IS NULL";
    }
    
    const absensi = await db.prepare(query).all(...params);
    res.json(absensi);
  });

  app.post("/api/absensi", async (req, res) => {
    const { records, tanggal, id_kelas_tahun, id_tahun, semester, id_guru, id_mapel } = req.body;
    console.log("Saving attendance:", { records, tanggal, id_kelas_tahun, id_tahun, semester, id_guru, id_mapel });
    
    let deleteQuery = "DELETE FROM Absensi WHERE tanggal = ? AND id_kelas_tahun = ?";
    let deleteParams: any[] = [tanggal, id_kelas_tahun];
    
    if (id_mapel) {
      deleteQuery += " AND id_mapel = ?";
      deleteParams.push(id_mapel);
    } else {
      deleteQuery += " AND id_mapel IS NULL";
    }
    
    const deleteStmt = db.prepare(deleteQuery);
    const insertStmt = db.prepare(`
      INSERT INTO Absensi (tanggal, id_siswa, id_kelas_tahun, id_tahun, semester, status, id_guru, id_mapel)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction(async data => {
      deleteStmt.run(...deleteParams);
      for (const record of data) {
        insertStmt.run(tanggal, record.id_siswa, id_kelas_tahun, id_tahun, semester, record.status, id_guru || null, id_mapel || null);
      }
    });

    await transaction(records);
    res.json({ success: true });
  });

  app.delete("/api/absensi", async (req, res) => {
    const { tanggal, id_kelas_tahun, id_mapel } = req.query;
    
    let deleteQuery = "DELETE FROM Absensi WHERE tanggal = ? AND id_kelas_tahun = ?";
    let deleteParams: any[] = [tanggal, id_kelas_tahun];
    
    if (id_mapel) {
      deleteQuery += " AND id_mapel = ?";
      deleteParams.push(id_mapel);
    } else {
      deleteQuery += " AND id_mapel IS NULL";
    }
    
    try {
      await db.prepare(deleteQuery).run(...deleteParams);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/users", async (req, res) => {
    const users = await db.prepare("SELECT * FROM Users ORDER BY nama ASC").all();
    res.json(users);
  });

  app.post("/api/users", async (req, res) => {
    console.log("POST /api/users called with body:", req.body);
    const { nama, email, role, nip, mapel, kelas } = req.body;
    try {
      const result = await db.prepare("INSERT INTO Users (nama, email, role, nip, mapel, kelas) VALUES (?, ?, ?, ?, ?, ?)").run(nama, email, role, nip, mapel || null, kelas || null);
      res.json({ success: true, id_user: result.lastInsertRowid });
    } catch (err: any) {
      console.error("Error in POST /api/users:", err);
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/users/:id", async (req, res) => {
    const { id } = req.params;
    const { nama, email, role, nip, status, mapel, kelas } = req.body;
    try {
      await db.prepare("UPDATE Users SET nama = ?, email = ?, role = ?, nip = ?, status = ?, mapel = ?, kelas = ? WHERE id_user = ?")
        .run(nama, email, role, nip, status, mapel || null, kelas || null, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/users/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    try {
      const transaction = db.transaction(async () => {
        // Set wali_kelas to NULL in Kelas_Tahun before deleting user
        await db.prepare("UPDATE Kelas_Tahun SET wali_kelas = NULL WHERE wali_kelas = ?").run(id);
        await db.prepare("DELETE FROM Users WHERE id_user = ?").run(id);
      });
      await transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/reports/attendance-summary", async (req, res) => {
    const { id_kelas_tahun, month, year, id_mapel, status } = req.query;
    console.log("Fetching attendance summary for:", { id_kelas_tahun, month, year, id_mapel, status });
    if (!id_kelas_tahun || !month || !year) {
      return res.status(400).json({ error: "Missing parameters" });
    }

    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(Number(year), Number(month), 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

    let studentsQuery = `
      SELECT s.* FROM Siswa s
      JOIN Siswa_Kelas_Tahun skt ON s.id_siswa = skt.id_siswa
      WHERE skt.id_kelas_tahun = ? AND s.status != 'Nonaktif'
    `;
    let studentsParams: any[] = [id_kelas_tahun];

    if (status) {
      const statusList = (status as string).split(',');
      const placeholders = statusList.map(() => '?').join(',');
      studentsQuery += ` AND s.status IN (${placeholders})`;
      studentsParams.push(...statusList);
    }

    if (id_mapel) {
      studentsQuery += `
        AND EXISTS (
          SELECT 1 FROM Absensi a 
          WHERE a.id_siswa = s.id_siswa 
          AND a.id_kelas_tahun = ? 
          AND a.id_mapel = ?
        )
      `;
      studentsParams.push(id_kelas_tahun, id_mapel);
    }

    studentsQuery += " ORDER BY s.nama ASC";
    const students = await db.prepare(studentsQuery).all(...studentsParams);

    let attendanceQuery = `
      SELECT a.* FROM Absensi a
      WHERE a.id_kelas_tahun = ?
      AND a.tanggal BETWEEN ? AND ?
    `;
    let attendanceParams: any[] = [id_kelas_tahun, startDate, endDate];

    if (id_mapel) {
      attendanceQuery += " AND a.id_mapel = ?";
      attendanceParams.push(id_mapel);
    } else {
      attendanceQuery += " AND a.id_mapel IS NULL";
    }

    const attendance = await db.prepare(attendanceQuery).all(...attendanceParams);

    const hariKhusus = await db.prepare(`
      SELECT * FROM Hari_Khusus 
      WHERE tanggal BETWEEN ? AND ?
    `).all(startDate, endDate);

    res.json({ students, attendance, daysInMonth: lastDay, hariKhusus });
  });

  app.get("/api/hari-khusus", async (req, res) => {
    const { month, year } = req.query;
    let query = "SELECT * FROM Hari_Khusus";
    let params: any[] = [];
    if (month && year) {
      query += " WHERE to_char(tanggal::date, 'MM') = ? AND to_char(tanggal::date, 'YYYY') = ?";
      params.push(String(month).padStart(2, '0'), String(year));
    }
    const data = await db.prepare(query).all(...params);
    res.json(data);
  });

  app.post("/api/hari-khusus", async (req, res) => {
    const { tanggal, tipe, keterangan } = req.body;
    try {
      await db.prepare("INSERT INTO Hari_Khusus (tanggal, tipe, keterangan) VALUES (?, ?, ?) ON CONFLICT (tanggal) DO UPDATE SET tipe = EXCLUDED.tipe, keterangan = EXCLUDED.keterangan").run(tanggal, tipe, keterangan);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/hari-khusus/:tanggal", async (req, res) => {
    const { tanggal } = req.params;
    try {
      await db.prepare("DELETE FROM Hari_Khusus WHERE tanggal = ?").run(tanggal);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/settings", async (req, res) => {
    const settings = await db.prepare("SELECT * FROM Settings").all();
    const map: Record<string, string> = {};
    settings.forEach((s: any) => map[s.key] = s.value);
    res.json(map);
  });

  app.post("/api/settings", async (req, res) => {
    const settings = req.body;
    const stmt = db.prepare("INSERT INTO Settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value");
    const transaction = db.transaction(async data => {
      for (const [key, value] of Object.entries(data)) {
        await stmt.run(key, value);
      }
    });
    await transaction(settings);
    res.json({ success: true });
  });

  app.post("/api/users/update-nip", async (req, res) => {
    const { id_user, nip } = req.body;
    try {
      await db.prepare("UPDATE Users SET nip = ? WHERE id_user = ?").run(nip, id_user);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/teachers", async (req, res) => {
    const teachers = await db.prepare("SELECT * FROM Users WHERE role = 'guru_kelas' AND status = 'Aktif'").all();
    res.json(teachers);
  });

  app.get("/api/principals", async (req, res) => {
    const principals = await db.prepare("SELECT * FROM Users WHERE role = 'kepala_sekolah' AND status = 'Aktif'").all();
    res.json(principals);
  });

  app.get("/api/kelas-master", async (req, res) => {
    const classes = await db.prepare("SELECT * FROM Kelas_Master ORDER BY nama_kelas ASC").all();
    res.json(classes);
  });

  app.post("/api/kelas-master", async (req, res) => {
    console.log("POST /api/kelas-master called with body:", req.body);
    const { nama_kelas } = req.body;
    try {
      const result = await db.prepare("INSERT INTO Kelas_Master (nama_kelas) VALUES (?)").run(nama_kelas);
      res.json({ success: true, id_kelas_master: result.lastInsertRowid });
    } catch (err: any) {
      console.error("Error in POST /api/kelas-master:", err);
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/kelas-master/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    try {
      // Check if used in Kelas_Tahun
      const used = await db.prepare("SELECT 1 FROM Kelas_Tahun WHERE id_kelas_master = ?").get(id);
      if (used) {
        return res.status(400).json({ error: "Kelas master sedang digunakan di tahun ajaran tertentu. Hapus kelas tersebut terlebih dahulu." });
      }
      await db.prepare("DELETE FROM Kelas_Master WHERE id_kelas_master = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/kelas-tahun", async (req, res) => {
    console.log("POST /api/kelas-tahun called with body:", req.body);
    const { id_kelas_master, id_tahun, wali_kelas } = req.body;
    try {
      const result = await db.prepare("INSERT INTO Kelas_Tahun (id_kelas_master, id_tahun, wali_kelas) VALUES (?, ?, ?)").run(id_kelas_master, id_tahun, wali_kelas || null);
      res.json({ success: true, id_kelas_tahun: result.lastInsertRowid });
    } catch (err: any) {
      console.error("Error in POST /api/kelas-tahun:", err);
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/tahun-ajaran/:id", async (req, res) => {
    const { id } = req.params;
    const { tahun_ajaran, semester, status } = req.body;
    try {
      if (status === 'Aktif') {
        await db.prepare("UPDATE Tahun_Ajaran SET status = 'Nonaktif'").run();
      }
      await db.prepare("UPDATE Tahun_Ajaran SET tahun_ajaran = ?, semester = ?, status = ? WHERE id_tahun = ?")
        .run(tahun_ajaran, semester, status, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/tahun-ajaran/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    try {
      const transaction = db.transaction(async () => {
        // Delete related records
        await db.prepare("DELETE FROM Absensi WHERE id_tahun = ?").run(id);
        await db.prepare("DELETE FROM Siswa_Kelas_Tahun WHERE id_kelas_tahun IN (SELECT id_kelas_tahun FROM Kelas_Tahun WHERE id_tahun = ?)").run(id);
        await db.prepare("DELETE FROM Kelas_Tahun WHERE id_tahun = ?").run(id);
        await db.prepare("DELETE FROM Tahun_Ajaran WHERE id_tahun = ?").run(id);
      });
      await transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/kelas-tahun/:id", async (req, res) => {
    const { id } = req.params;
    const { wali_kelas } = req.body;
    try {
      await db.prepare("UPDATE Kelas_Tahun SET wali_kelas = ? WHERE id_kelas_tahun = ?")
        .run(wali_kelas || null, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/kelas-tahun/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    try {
      const transaction = db.transaction(async () => {
        // Delete related attendance
        await db.prepare("DELETE FROM Absensi WHERE id_kelas_tahun = ?").run(id);
        // Delete student class associations
        await db.prepare("DELETE FROM Siswa_Kelas_Tahun WHERE id_kelas_tahun = ?").run(id);
        // Delete the class entry
        await db.prepare("DELETE FROM Kelas_Tahun WHERE id_kelas_tahun = ?").run(id);
      });
      await transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/siswa", async (req, res) => {
    const { id_kelas_tahun, status, id_tahun } = req.query;
    let query = `
      SELECT s.*, km.nama_kelas, skt.id_kelas_tahun 
      FROM Siswa s
      LEFT JOIN (
        SELECT skt_inner.id_siswa, skt_inner.id_kelas_tahun, kt_inner.id_kelas_master
        FROM Siswa_Kelas_Tahun skt_inner
        JOIN Kelas_Tahun kt_inner ON skt_inner.id_kelas_tahun = kt_inner.id_kelas_tahun
        ${id_tahun ? `WHERE kt_inner.id_tahun = ?` : ''}
      ) skt ON s.id_siswa = skt.id_siswa
      LEFT JOIN Kelas_Master km ON skt.id_kelas_master = km.id_kelas_master
      WHERE 1=1
    `;
    let params: any[] = [];
    
    if (id_tahun) {
      params.push(id_tahun);
    }

    if (status) {
      const statusList = (status as string).split(',');
      const placeholders = statusList.map(() => '?').join(',');
      query += ` AND s.status IN (${placeholders})`;
      params.push(...statusList);
    } else if (id_kelas_tahun) {
      query += " AND s.status IN ('Aktif', 'Lulus', 'Perbaikan')";
    } else {
      query += " AND s.status = 'Aktif'";
    }

    if (id_kelas_tahun) {
      query += " AND skt.id_kelas_tahun = ?";
      params.push(id_kelas_tahun);
    }
    
    query += " GROUP BY s.id_siswa, km.nama_kelas, skt.id_kelas_tahun ORDER BY s.nama ASC";
    const siswa = await db.prepare(query).all(...params);
    res.json(siswa);
  });

  app.post("/api/lulus", async (req, res) => {
    const { studentIds } = req.body;
    try {
      const transaction = db.transaction(async () => {
        const stmtUpdate = db.prepare("UPDATE Siswa SET status = 'Lulus' WHERE id_siswa = ?");
        for (const id_siswa of studentIds) {
          await stmtUpdate.run(id_siswa);
        }
      });
      await transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/siswa", async (req, res) => {
    console.log("POST /api/siswa called with body:", req.body);
    const { nama, nis, nisn, jenis_kelamin, id_kelas_tahun } = req.body;
    
    try {
      const transaction = db.transaction(async () => {
        const result = await db.prepare("INSERT INTO Siswa (nama, nis, nisn, jenis_kelamin) VALUES (?, ?, ?, ?)").run(nama, nis, nisn || null, jenis_kelamin);
        const id_siswa = result.lastInsertRowid;
        
        if (id_kelas_tahun) {
          await db.prepare("INSERT INTO Siswa_Kelas_Tahun (id_siswa, id_kelas_tahun) VALUES (?, ?)").run(id_siswa, id_kelas_tahun);
        }
        return id_siswa;
      });

      const id_siswa = await transaction();
      res.json({ success: true, id_siswa });
    } catch (err: any) {
      console.error("Error in POST /api/siswa:", err);
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/siswa/:id/history", async (req, res) => {
    const { id } = req.params;
    try {
      const history = await db.prepare(`
        SELECT skt.id_kelas_tahun, kt.id_tahun, km.nama_kelas, ta.tahun_ajaran, ta.semester
        FROM Siswa_Kelas_Tahun skt
        JOIN Kelas_Tahun kt ON skt.id_kelas_tahun = kt.id_kelas_tahun
        JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
        JOIN Tahun_Ajaran ta ON kt.id_tahun = ta.id_tahun
        WHERE skt.id_siswa = ?
        ORDER BY ta.tahun_ajaran ASC, ta.semester ASC
      `).all(id);
      res.json(history);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/siswa/:id/status", async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    try {
      await db.prepare("UPDATE Siswa SET status = ? WHERE id_siswa = ?").run(status, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/siswa/:id", async (req, res) => {
    const { id } = req.params;
    const { nama, nis, nisn, jenis_kelamin, id_kelas_tahun, id_tahun } = req.body;
    try {
      const transaction = db.transaction(async () => {
        await db.prepare("UPDATE Siswa SET nama = ?, nis = ?, nisn = ?, jenis_kelamin = ? WHERE id_siswa = ?")
          .run(nama, nis, nisn, jenis_kelamin, id);
        
        if (id_tahun) {
          // Delete existing class mapping for this specific year
          await db.prepare(`
            DELETE FROM Siswa_Kelas_Tahun 
            WHERE id_siswa = ? AND id_kelas_tahun IN (
              SELECT id_kelas_tahun FROM Kelas_Tahun WHERE id_tahun = ?
            )
          `).run(id, id_tahun);
          
          if (id_kelas_tahun) {
            // Insert new class mapping for this year
            await db.prepare("INSERT INTO Siswa_Kelas_Tahun (id_siswa, id_kelas_tahun) VALUES (?, ?)").run(id, id_kelas_tahun);
          }
        }
      });
      await transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/siswa/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    try {
      await db.prepare("UPDATE Siswa SET status = 'Nonaktif' WHERE id_siswa = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/promote", async (req, res) => {
    const { studentIds, targetKelasTahunId } = req.body;
    try {
      const transaction = db.transaction(async () => {
        // Get the target year id
        const targetClass = await db.prepare("SELECT id_tahun FROM Kelas_Tahun WHERE id_kelas_tahun = ?").get(targetKelasTahunId) as any;
        if (!targetClass) throw new Error("Target class not found");
        
        const stmtInsert = db.prepare("INSERT INTO Siswa_Kelas_Tahun (id_siswa, id_kelas_tahun) VALUES (?, ?)");
        const stmtUpdate = db.prepare("UPDATE Siswa_Kelas_Tahun SET id_kelas_tahun = ? WHERE id_siswa = ? AND id_kelas_tahun IN (SELECT id_kelas_tahun FROM Kelas_Tahun WHERE id_tahun = ?)");
        
        const stmtUpdateStatus = db.prepare("UPDATE Siswa SET status = 'Aktif' WHERE id_siswa = ?");
        
        for (const id_siswa of studentIds) {
          // Check if student already has a class in the target year
          const existingInYear = await db.prepare(`
            SELECT skt.id_kelas_tahun 
            FROM Siswa_Kelas_Tahun skt
            JOIN Kelas_Tahun kt ON skt.id_kelas_tahun = kt.id_kelas_tahun
            WHERE skt.id_siswa = ? AND kt.id_tahun = ?
          `).get(id_siswa, targetClass.id_tahun);
          
          if (existingInYear) {
            await stmtUpdate.run(targetKelasTahunId, id_siswa, targetClass.id_tahun);
          } else {
            await stmtInsert.run(id_siswa, targetKelasTahunId);
          }
          await stmtUpdateStatus.run(id_siswa);
        }
      });
      await transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/stats", async (req, res) => {
    const { yearId, date } = req.query;
    if (!yearId) return res.status(400).json({ error: "yearId is required" });
    const targetDate = date || 'now';
    const dateValue = targetDate === 'now' ? await db.prepare("SELECT CURRENT_DATE as d").get() as any : { d: targetDate };

    const stats = {
      total_siswa: await db.prepare(`
        SELECT count(DISTINCT id_siswa) as count 
        FROM Siswa_Kelas_Tahun skt
        JOIN Kelas_Tahun kt ON skt.id_kelas_tahun = kt.id_kelas_tahun
        WHERE kt.id_tahun = ?
      `).get(yearId) as any,
      total_kelas: await db.prepare("SELECT count(*) as count FROM Kelas_Tahun WHERE id_tahun = ?").get(yearId) as any,
      kehadiran_hari_ini: await db.prepare(`
        SELECT status, count(*) as count 
        FROM Absensi 
        WHERE id_tahun = ? AND tanggal = ? AND id_mapel IS NULL
        GROUP BY status
      `).all(yearId, dateValue.d),
      per_kelas: await db.prepare(`
        SELECT 
          km.nama_kelas,
          (SELECT count(*) FROM Siswa_Kelas_Tahun skt WHERE skt.id_kelas_tahun = kt.id_kelas_tahun) as total_siswa,
          (SELECT count(*) FROM Absensi a WHERE a.id_kelas_tahun = kt.id_kelas_tahun AND a.tanggal = ? AND a.status = 'Hadir' AND a.id_mapel IS NULL) as hadir_hari_ini
        FROM Kelas_Tahun kt
        JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
        WHERE kt.id_tahun = ?
      `).all(dateValue.d, yearId)
    };
    res.json(stats);
  });

  app.get("/api/mapel", async (req, res) => {
    const mapels = await db.prepare("SELECT * FROM Mapel ORDER BY id ASC").all();
    res.json(mapels);
  });

  app.get("/api/kkm", async (req, res) => {
    const { kelas_tahun_id } = req.query;
    if (!kelas_tahun_id) return res.status(400).json({ error: "Missing kelas_tahun_id" });
    const data = await db.prepare("SELECT * FROM KKM WHERE kelas_tahun_id = ?").all(kelas_tahun_id);
    res.json(data);
  });

  app.post("/api/kkm", async (req, res) => {
    const { mapel_id, kelas_tahun_id, kkm_value } = req.body;
    try {
      await db.prepare(`
        INSERT INTO KKM (mapel_id, kelas_tahun_id, kkm_value) 
        VALUES (?, ?, ?) 
        ON CONFLICT(mapel_id, kelas_tahun_id) 
        DO UPDATE SET kkm_value = excluded.kkm_value
      `).run(mapel_id, kelas_tahun_id, kkm_value);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/mapel", async (req, res) => {
    const { kode_mapel, nama_mapel, kategori, fase } = req.body;
    try {
      const result = await db.prepare("INSERT INTO Mapel (kode_mapel, nama_mapel, kategori, fase) VALUES (?, ?, ?, ?)").run(kode_mapel, nama_mapel, kategori || 'Wajib', fase || 'Semua');
      res.json({ success: true, id: result.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/mapel/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const { kode_mapel, nama_mapel, kategori, fase } = req.body;
    try {
      await db.prepare("UPDATE Mapel SET kode_mapel = ?, nama_mapel = ?, kategori = ?, fase = ? WHERE id = ?").run(kode_mapel, nama_mapel, kategori || 'Wajib', fase || 'Semua', id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/mapel/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    try {
      await db.prepare("DELETE FROM Mapel WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/capaian-kompetensi", async (req, res) => {
    const { mapel_id } = req.query;
    if (mapel_id) {
      const capaian = await db.prepare("SELECT * FROM Capaian_Kompetensi WHERE mapel_id = ? ORDER BY id ASC").all(mapel_id);
      res.json(capaian);
    } else {
      const capaian = await db.prepare("SELECT * FROM Capaian_Kompetensi ORDER BY id ASC").all();
      res.json(capaian);
    }
  });

  app.post("/api/capaian-kompetensi", async (req, res) => {
    const { mapel_id, deskripsi } = req.body;
    try {
      await db.prepare("INSERT INTO Capaian_Kompetensi (mapel_id, deskripsi) VALUES (?, ?)").run(mapel_id, deskripsi);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/capaian-kompetensi/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    try {
      await db.prepare("DELETE FROM Capaian_Kompetensi WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/deskripsi-ekskul", async (req, res) => {
    const { kegiatan } = req.query;
    if (kegiatan) {
      const deskripsi = await db.prepare("SELECT * FROM Deskripsi_Ekskul WHERE kegiatan = ? ORDER BY id ASC").all(kegiatan);
      res.json(deskripsi);
    } else {
      const deskripsi = await db.prepare("SELECT * FROM Deskripsi_Ekskul ORDER BY id ASC").all();
      res.json(deskripsi);
    }
  });

  app.post("/api/deskripsi-ekskul", async (req, res) => {
    const { kegiatan, deskripsi } = req.body;
    try {
      await db.prepare("INSERT INTO Deskripsi_Ekskul (kegiatan, deskripsi) VALUES (?, ?)").run(kegiatan, deskripsi);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/deskripsi-ekskul/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    try {
      await db.prepare("DELETE FROM Deskripsi_Ekskul WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/nilai", async (req, res) => {
    const { kelas_tahun_id, semester, tahun_ajaran } = req.query;
    if (!kelas_tahun_id || !semester || !tahun_ajaran) {
      return res.status(400).json({ error: "Missing parameters" });
    }
    const nilai = await db.prepare(`
      SELECT ns.* 
      FROM Nilai_Siswa ns
      JOIN Siswa_Kelas_Tahun skt ON ns.siswa_id = skt.id_siswa
      WHERE skt.id_kelas_tahun = ? AND ns.semester = ? AND ns.tahun_ajaran = ?
    `).all(kelas_tahun_id, semester, tahun_ajaran);
    res.json(nilai);
  });

  app.post("/api/nilai", async (req, res) => {
    const { siswa_id, mapel_id, semester, tahun_ajaran, nilai, capaian_kompetensi } = req.body;
    try {
      await db.prepare(`
        INSERT INTO Nilai_Siswa (siswa_id, mapel_id, semester, tahun_ajaran, nilai, capaian_kompetensi)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(siswa_id, mapel_id, semester, tahun_ajaran) 
        DO UPDATE SET nilai = excluded.nilai, capaian_kompetensi = excluded.capaian_kompetensi
      `).run(siswa_id, mapel_id, semester, tahun_ajaran, nilai, capaian_kompetensi || '');
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/nilai/bulk", async (req, res) => {
    const { records } = req.body;
    try {
      const transaction = db.transaction(async recs => {
        const stmt = db.prepare(`
          INSERT INTO Nilai_Siswa (siswa_id, mapel_id, semester, tahun_ajaran, nilai, capaian_kompetensi)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(siswa_id, mapel_id, semester, tahun_ajaran) 
          DO UPDATE SET nilai = excluded.nilai, capaian_kompetensi = excluded.capaian_kompetensi
        `);
        for (const r of recs) {
          await stmt.run(r.siswa_id, r.mapel_id, r.semester, r.tahun_ajaran, r.nilai, r.capaian_kompetensi || '');
        }
      });
      await transaction(records);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/ekstrakurikuler", async (req, res) => {
    const { siswa_id, kelas_tahun_id, semester, tahun_ajaran } = req.query;
    if (!semester || !tahun_ajaran) {
      return res.status(400).json({ error: "Missing parameters" });
    }
    
    if (kelas_tahun_id) {
      const data = await db.prepare(`
        SELECT e.* FROM Ekstrakurikuler e
        JOIN Siswa_Kelas_Tahun skt ON e.siswa_id = skt.id_siswa
        WHERE skt.id_kelas_tahun = ? AND e.semester = ? AND e.tahun_ajaran = ?
      `).all(kelas_tahun_id, semester, tahun_ajaran);
      return res.json(data);
    } else if (siswa_id) {
      const data = await db.prepare(`
        SELECT * FROM Ekstrakurikuler 
        WHERE siswa_id = ? AND semester = ? AND tahun_ajaran = ?
      `).all(siswa_id, semester, tahun_ajaran);
      return res.json(data);
    }
    return res.status(400).json({ error: "Missing siswa_id or kelas_tahun_id" });
  });

  app.post("/api/ekstrakurikuler/batch", async (req, res) => {
    const { data } = req.body;
    try {
      const transaction = db.transaction(async (items: any[]) => {
        for (const item of items) {
          const { siswa_id, semester, tahun_ajaran, kegiatan, predikat, keterangan } = item;
          // Delete existing for this student, semester, year, and kegiatan
          await db.prepare(`
            DELETE FROM Ekstrakurikuler 
            WHERE siswa_id = ? AND semester = ? AND tahun_ajaran = ? AND kegiatan = ?
          `).run(siswa_id, semester, tahun_ajaran, kegiatan);
          
          if (predikat) {
            await db.prepare(`
              INSERT INTO Ekstrakurikuler (siswa_id, semester, tahun_ajaran, kegiatan, predikat, keterangan)
              VALUES (?, ?, ?, ?, ?, ?)
            `).run(siswa_id, semester, tahun_ajaran, kegiatan, predikat, keterangan || '');
          }
        }
      });
      await transaction(data);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/ekstrakurikuler", async (req, res) => {
    const { siswa_id, semester, tahun_ajaran, kegiatan, predikat, keterangan } = req.body;
    try {
      await db.prepare(`
        INSERT INTO Ekstrakurikuler (siswa_id, semester, tahun_ajaran, kegiatan, predikat, keterangan)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(siswa_id, semester, tahun_ajaran, kegiatan, predikat, keterangan || '');
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/ekstrakurikuler/:id", async (req, res) => {
    try {
      await db.prepare("DELETE FROM Ekstrakurikuler WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/raport-status", async (req, res) => {
    const { kelas_tahun_id, semester, tahun_ajaran } = req.query;
    if (!kelas_tahun_id || !semester || !tahun_ajaran) {
      return res.status(400).json({ error: "Missing parameters" });
    }
    
    try {
      // Get all students in the class
      const students = await db.prepare(`
        SELECT s.id_siswa, s.nama 
        FROM Siswa s
        JOIN Siswa_Kelas_Tahun skt ON s.id_siswa = skt.id_siswa
        WHERE skt.id_kelas_tahun = ?
      `).all(kelas_tahun_id);

      // Get all mapel for the class (based on fase)
      const kelasObj = await db.prepare(`
        SELECT km.nama_kelas 
        FROM Kelas_Tahun kt
        JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
        WHERE kt.id_kelas_tahun = ?
      `).get(kelas_tahun_id) as any;
      
      let totalMapel = 0;
      if (kelasObj) {
        let fase = 'Semua';
        const nama_kelas = kelasObj.nama_kelas || '';
        if (nama_kelas.includes('1') || nama_kelas.includes('2')) fase = 'A';
        else if (nama_kelas.includes('3') || nama_kelas.includes('4')) fase = 'B';
        else if (nama_kelas.includes('5') || nama_kelas.includes('6')) fase = 'C';

        const mapel = await db.prepare(`
          SELECT id FROM Mapel WHERE fase LIKE ? OR fase = 'Semua'
        `).all(`%${fase}%`);
        totalMapel = mapel.length;
      }

      // Get all nilai for the class
      const nilai = await db.prepare(`
        SELECT id_siswa as siswa_id, COUNT(DISTINCT id_mapel) as mapel_count
        FROM Nilai_Siswa
        WHERE id_kelas_tahun = ? AND semester = ? AND id_tahun = (SELECT id_tahun FROM Tahun_Ajaran WHERE tahun_ajaran = ?)
        GROUP BY id_siswa
      `).all(kelas_tahun_id, semester, tahun_ajaran);
      
      const nilaiMap = new Map();
      nilai.forEach((n: any) => nilaiMap.set(n.siswa_id, n.mapel_count));

      // Get all catatan for the class
      const catatan = await db.prepare(`
        SELECT rc.siswa_id, rc.catatan, rc.kokurikuler, rc.keterangan_kenaikan
        FROM Raport_Catatan rc
        JOIN Siswa_Kelas_Tahun skt ON rc.siswa_id = skt.id_siswa
        WHERE skt.id_kelas_tahun = ? AND rc.semester = ? AND rc.tahun_ajaran = ?
      `).all(kelas_tahun_id, semester, tahun_ajaran);
      
      const catatanMap = new Map();
      catatan.forEach((c: any) => catatanMap.set(c.siswa_id, c));

      const statuses = students.map((s: any) => {
        const studentNilaiCount = nilaiMap.get(s.id_siswa) || 0;
        const studentCatatan = catatanMap.get(s.id_siswa);
        
        // Check if all mapel have nilai
        const hasAllNilai = totalMapel > 0 && studentNilaiCount >= totalMapel;
        
        // Check if catatan and kokurikuler are filled
        const hasCatatan = studentCatatan && studentCatatan.catatan && studentCatatan.catatan.trim() !== '';
        const hasKokurikuler = studentCatatan && studentCatatan.kokurikuler && studentCatatan.kokurikuler.trim() !== '';
        
        // Check kenaikan if semester genap
        let hasKenaikan = true;
        if (semester.toString().toLowerCase() === 'genap' || semester === '2') {
          hasKenaikan = studentCatatan && studentCatatan.keterangan_kenaikan && studentCatatan.keterangan_kenaikan.trim() !== '';
        }

        const isComplete = hasAllNilai && hasCatatan && hasKokurikuler && hasKenaikan;

        return {
          id_siswa: s.id_siswa,
          isComplete: !!isComplete
        };
      });

      res.json(statuses);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/raport-catatan", async (req, res) => {
    const { siswa_id, kelas_tahun_id, semester, tahun_ajaran } = req.query;
    if (!semester || !tahun_ajaran) {
      return res.status(400).json({ error: "Missing parameters" });
    }
    
    if (kelas_tahun_id) {
      const data = await db.prepare(`
        SELECT rc.* FROM Raport_Catatan rc
        JOIN Siswa_Kelas_Tahun skt ON rc.siswa_id = skt.id_siswa
        WHERE skt.id_kelas_tahun = ? AND rc.semester = ? AND rc.tahun_ajaran = ?
      `).all(kelas_tahun_id, semester, tahun_ajaran);
      return res.json(data);
    } else if (siswa_id) {
      const data = await db.prepare(`
        SELECT * FROM Raport_Catatan 
        WHERE siswa_id = ? AND semester = ? AND tahun_ajaran = ?
      `).get(siswa_id, semester, tahun_ajaran);
      return res.json(data || { catatan: '', keterangan_kenaikan: '', kokurikuler: '' });
    }
    return res.status(400).json({ error: "Missing siswa_id or kelas_tahun_id" });
  });

  app.get("/api/template-catatan", async (req, res) => {
    const { tipe } = req.query;
    if (tipe) {
      const templates = await db.prepare("SELECT * FROM Template_Catatan WHERE tipe = ? ORDER BY id ASC").all(tipe);
      res.json(templates);
    } else {
      const templates = await db.prepare("SELECT * FROM Template_Catatan ORDER BY id ASC").all();
      res.json(templates);
    }
  });

  app.post("/api/template-catatan", async (req, res) => {
    const { tipe, deskripsi } = req.body;
    try {
      await db.prepare("INSERT INTO Template_Catatan (tipe, deskripsi) VALUES (?, ?)").run(tipe, deskripsi);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/template-catatan/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    try {
      await db.prepare("DELETE FROM Template_Catatan WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/raport-catatan", async (req, res) => {
    const { siswa_id, semester, tahun_ajaran, catatan, keterangan_kenaikan, kokurikuler } = req.body;
    try {
      await db.prepare(`
        INSERT INTO Raport_Catatan (siswa_id, semester, tahun_ajaran, catatan, keterangan_kenaikan, kokurikuler)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(siswa_id, semester, tahun_ajaran) 
        DO UPDATE SET catatan = excluded.catatan, keterangan_kenaikan = excluded.keterangan_kenaikan, kokurikuler = excluded.kokurikuler
      `).run(siswa_id, semester, tahun_ajaran, catatan || '', keterangan_kenaikan || '', kokurikuler || '');
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/api/dashboard-stats-new", async (req, res) => {
    const { tanggal, id_kelas_tahun, bulan, semester, id_tahun, status } = req.query;
    
    // Default to active year if not provided
    const activeYear = await db.prepare("SELECT * FROM Tahun_Ajaran WHERE status = 'Aktif' LIMIT 1").get() as any;
    let targetTahunId = id_tahun || (activeYear ? activeYear.id_tahun : null);
    let targetSemester = semester || (activeYear ? activeYear.semester : null);

    // If a specific semester is requested, try to find the matching id_tahun for the same tahun_ajaran
    if (semester && activeYear) {
      const requestedYear = await db.prepare("SELECT * FROM Tahun_Ajaran WHERE tahun_ajaran = ? AND semester = ?").get(activeYear.tahun_ajaran, semester) as any;
      if (requestedYear) {
        targetTahunId = requestedYear.id_tahun;
        targetSemester = requestedYear.semester;
      }
    }
    
    // 1. Total Siswa (Active students in the target year)
    let totalSiswaQuery = "SELECT count(DISTINCT skt.id_siswa) as count FROM Siswa_Kelas_Tahun skt JOIN Siswa s ON skt.id_siswa = s.id_siswa WHERE 1=1";
    let totalSiswaParams: any[] = [];
    
    if (status) {
      const statusList = (status as string).split(',');
      const placeholders = statusList.map(() => '?').join(',');
      totalSiswaQuery += ` AND s.status IN (${placeholders})`;
      totalSiswaParams.push(...statusList);
    } else {
      totalSiswaQuery += " AND s.status = 'Aktif'";
    }

    if (id_kelas_tahun) {
      totalSiswaQuery += " AND skt.id_kelas_tahun = ?";
      totalSiswaParams.push(id_kelas_tahun);
    } else if (targetTahunId) {
      totalSiswaQuery += " AND skt.id_kelas_tahun IN (SELECT id_kelas_tahun FROM Kelas_Tahun WHERE id_tahun = ?)";
      totalSiswaParams.push(targetTahunId);
    }
    const totalSiswa = await db.prepare(totalSiswaQuery).get(...totalSiswaParams) as any;
    
    // 2. Absensi for the selected period (Ringkasan Kehadiran Hari Ini / Periode)
    let absensiQuery = "SELECT * FROM Absensi WHERE 1=1";
    const params: any[] = [];
    
    if (tanggal) {
      absensiQuery += " AND tanggal = ?";
      params.push(tanggal);
    }
    if (id_kelas_tahun) {
      absensiQuery += " AND id_kelas_tahun = ?";
      params.push(id_kelas_tahun);
    }
    if (bulan) {
      absensiQuery += " AND to_char(tanggal::date, 'MM') = ?";
      params.push(String(bulan).padStart(2, '0'));
    }
    if (targetSemester) {
      absensiQuery += " AND semester = ?";
      params.push(targetSemester);
    }
    if (targetTahunId) {
      absensiQuery += " AND id_tahun = ?";
      params.push(targetTahunId);
    }
    
    const absensi = await db.prepare(absensiQuery).all(...params) as any[];
    
    const hadir = absensi.filter(a => a.status === 'Hadir').length;
    const sakit = absensi.filter(a => a.status === 'Sakit').length;
    const izin = absensi.filter(a => a.status === 'Izin').length;
    const alpha = absensi.filter(a => a.status === 'Alpha').length;
    const tidakHadir = sakit + izin + alpha;
    
    // 3. Trend 7 hari terakhir atau berdasarkan bulan yang dipilih
    const targetDate = tanggal ? String(tanggal) : new Date().toISOString().split('T')[0];
    let trendQueryStr = `
      SELECT tanggal, 
             SUM(CASE WHEN status = 'Hadir' THEN 1 ELSE 0 END)::int as hadir,
             SUM(CASE WHEN status = 'Sakit' THEN 1 ELSE 0 END)::int as sakit,
             SUM(CASE WHEN status = 'Izin' THEN 1 ELSE 0 END)::int as izin,
             SUM(CASE WHEN status = 'Alpha' THEN 1 ELSE 0 END)::int as alpha,
             SUM(CASE WHEN status != 'Hadir' THEN 1 ELSE 0 END)::int as tidak_hadir
      FROM Absensi
      WHERE 1=1
    `;
    const trendParams: any[] = [];
    
    if (bulan) {
      trendQueryStr += " AND to_char(tanggal::date, 'MM') = ?";
      trendParams.push(String(bulan).padStart(2, '0'));
    } else {
      trendQueryStr += " AND tanggal <= ? AND tanggal::date > ?::date - interval '7 days'";
      trendParams.push(targetDate, targetDate);
    }

    if (targetTahunId) {
      trendQueryStr += " AND id_tahun = ?";
      trendParams.push(targetTahunId);
    }
    if (targetSemester) {
      trendQueryStr += " AND semester = ?";
      trendParams.push(targetSemester);
    }
    if (id_kelas_tahun) {
      trendQueryStr += " AND id_kelas_tahun = ?";
      trendParams.push(id_kelas_tahun);
    }
    trendQueryStr += " GROUP BY tanggal ORDER BY tanggal ASC";
    const trendQuery = await db.prepare(trendQueryStr).all(...trendParams);

    // 4. Kehadiran per kelas (Statistik & Grafik)
    let kelasQuery = [];
    if (targetTahunId) {
      let kQueryStr = `
        SELECT kt.id_kelas_tahun, km.nama_kelas, 
               SUM(CASE WHEN a.status = 'Hadir' THEN 1 ELSE 0 END)::int as hadir,
               SUM(CASE WHEN a.status = 'Sakit' THEN 1 ELSE 0 END)::int as sakit,
               SUM(CASE WHEN a.status = 'Izin' THEN 1 ELSE 0 END)::int as izin,
               SUM(CASE WHEN a.status = 'Alpha' THEN 1 ELSE 0 END)::int as alpha,
               COUNT(DISTINCT s.id_siswa)::int as total_siswa,
               COUNT(DISTINCT a.tanggal)::int as hari_efektif
        FROM Kelas_Tahun kt
        JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
        LEFT JOIN Siswa_Kelas_Tahun skt ON kt.id_kelas_tahun = skt.id_kelas_tahun
      `;
      
      const kParams: any[] = [];
      
      if (status) {
        const statusList = (status as string).split(',');
        const placeholders = statusList.map(() => '?').join(',');
        kQueryStr += ` LEFT JOIN Siswa s ON skt.id_siswa = s.id_siswa AND s.status IN (${placeholders})`;
        kParams.push(...statusList);
      } else {
        kQueryStr += ` LEFT JOIN Siswa s ON skt.id_siswa = s.id_siswa AND s.status = 'Aktif'`;
      }
      
      kQueryStr += ` LEFT JOIN Absensi a ON skt.id_siswa = a.id_siswa AND kt.id_kelas_tahun = a.id_kelas_tahun`;
      
      let aConditions = [];
      if (tanggal) { aConditions.push("a.tanggal = ?"); kParams.push(tanggal); }
      if (bulan) { aConditions.push("to_char(a.tanggal::date, 'MM') = ?"); kParams.push(String(bulan).padStart(2, '0')); }
      if (targetSemester) { aConditions.push("a.semester = ?"); kParams.push(targetSemester); }
      if (targetTahunId) { aConditions.push("a.id_tahun = ?"); kParams.push(targetTahunId); }
      
      if (aConditions.length > 0) {
        kQueryStr += " AND " + aConditions.join(" AND ");
      }
      
      kQueryStr += " WHERE kt.id_tahun = ?";
      kParams.push(targetTahunId);
      
      if (id_kelas_tahun) {
        kQueryStr += " AND kt.id_kelas_tahun = ?";
        kParams.push(id_kelas_tahun);
      }
      
      kQueryStr += " GROUP BY kt.id_kelas_tahun, km.nama_kelas ORDER BY km.nama_kelas ASC";
      kelasQuery = await db.prepare(kQueryStr).all(...kParams) as any[];
    }

    let persentaseKehadiran = 0;
    if (kelasQuery.length > 0) {
      let totalKehadiranSeluruhKelas = 0;
      kelasQuery.forEach((k: any) => {
        const total_expected = k.total_siswa * (k.hari_efektif || 1);
        if (total_expected > 0) {
          const sakitPct = (k.sakit / total_expected) * 100;
          const izinPct = (k.izin / total_expected) * 100;
          const alphaPct = (k.alpha / total_expected) * 100;
          const hadirPct = 100 - (sakitPct + izinPct + alphaPct);
          totalKehadiranSeluruhKelas += hadirPct;
        }
      });
      persentaseKehadiran = Math.round(totalKehadiranSeluruhKelas / kelasQuery.length);
      if (isNaN(persentaseKehadiran)) persentaseKehadiran = 0;
    } else {
      const totalAbsensi = absensi.length;
      persentaseKehadiran = totalAbsensi > 0 ? Math.round((hadir / totalAbsensi) * 100) : 0;
      if (isNaN(persentaseKehadiran)) persentaseKehadiran = 0;
    }

    // 5. Daftar Siswa Tidak Hadir (Rekap Total)
    let siswaTidakHadirQuery = `
      SELECT s.nama, km.nama_kelas, 
             SUM(CASE WHEN a.status = 'Sakit' THEN 1 ELSE 0 END)::int as sakit,
             SUM(CASE WHEN a.status = 'Izin' THEN 1 ELSE 0 END)::int as izin,
             SUM(CASE WHEN a.status = 'Alpha' THEN 1 ELSE 0 END)::int as alpha
      FROM Absensi a
      JOIN Siswa s ON a.id_siswa = s.id_siswa
      JOIN Kelas_Tahun kt ON a.id_kelas_tahun = kt.id_kelas_tahun
      JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
      WHERE a.status != 'Hadir'
    `;
    const sthParams: any[] = [];
    if (tanggal) { siswaTidakHadirQuery += " AND a.tanggal = ?"; sthParams.push(tanggal); }
    if (bulan) { siswaTidakHadirQuery += " AND to_char(a.tanggal::date, 'MM') = ?"; sthParams.push(String(bulan).padStart(2, '0')); }
    if (targetSemester) { siswaTidakHadirQuery += " AND a.semester = ?"; sthParams.push(targetSemester); }
    if (targetTahunId) { siswaTidakHadirQuery += " AND a.id_tahun = ?"; sthParams.push(targetTahunId); }
    if (id_kelas_tahun) { siswaTidakHadirQuery += " AND a.id_kelas_tahun = ?"; sthParams.push(id_kelas_tahun); }
    
    siswaTidakHadirQuery += " GROUP BY s.id_siswa, s.nama, km.nama_kelas ORDER BY km.nama_kelas ASC, s.nama ASC LIMIT 50";
    const siswaTidakHadir = await db.prepare(siswaTidakHadirQuery).all(...sthParams);

    // 6. Notifikasi (Alpha > 3, Sering Izin, Kelas Terendah)
    // We calculate this over the whole active semester/year, not just the filtered date
    let notifAlphaQuery = `
      SELECT a.id_siswa, s.nama, km.nama_kelas, COUNT(*)::int as jumlah
      FROM Absensi a
      JOIN Siswa s ON a.id_siswa = s.id_siswa
      JOIN Kelas_Tahun kt ON a.id_kelas_tahun = kt.id_kelas_tahun
      JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
      WHERE a.status = 'Alpha' AND a.id_tahun = ? AND a.semester = ?
      GROUP BY a.id_siswa, s.nama, km.nama_kelas
      HAVING COUNT(*) >= 3
      ORDER BY jumlah DESC LIMIT 5
    `;
    const notifAlpha = targetTahunId && targetSemester ? await db.prepare(notifAlphaQuery).all(targetTahunId, targetSemester) : [];

    let notifIzinQuery = `
      SELECT a.id_siswa, s.nama, km.nama_kelas, COUNT(*)::int as jumlah
      FROM Absensi a
      JOIN Siswa s ON a.id_siswa = s.id_siswa
      JOIN Kelas_Tahun kt ON a.id_kelas_tahun = kt.id_kelas_tahun
      JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
      WHERE a.status = 'Izin' AND a.id_tahun = ? AND a.semester = ?
      GROUP BY a.id_siswa, s.nama, km.nama_kelas
      HAVING COUNT(*) >= 3
      ORDER BY jumlah DESC LIMIT 5
    `;
    const notifIzin = targetTahunId && targetSemester ? await db.prepare(notifIzinQuery).all(targetTahunId, targetSemester) : [];

    // 7. Analisa Perbandingan (Bulan Ini vs Bulan Lalu)
    let perbandingan = null;
    if (targetTahunId && targetSemester) {
      const currentMonth = bulan ? String(bulan).padStart(2, '0') : new Date(targetDate).toISOString().slice(5, 7);
      const currentYear = new Date(targetDate).getFullYear();
      
      let prevMonthDate = new Date(`${currentYear}-${currentMonth}-01`);
      prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
      const prevMonth = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
      
      const getMonthStats = async (m: string) => {
        const q = `
          SELECT 
            SUM(CASE WHEN status = 'Hadir' THEN 1 ELSE 0 END)::int as hadir,
            COUNT(*)::int as total
          FROM Absensi
          WHERE id_tahun = ? AND semester = ? AND to_char(tanggal::date, 'MM') = ?
          ${id_kelas_tahun ? 'AND id_kelas_tahun = ?' : ''}
        `;
        const p = [targetTahunId, targetSemester, m];
        if (id_kelas_tahun) p.push(id_kelas_tahun);
        return await db.prepare(q).get(...p) as any;
      };
      
      const statsCurrent = await getMonthStats(currentMonth);
      const statsPrev = await getMonthStats(prevMonth);
      
      const pctCurrent = statsCurrent.total > 0 ? (statsCurrent.hadir / statsCurrent.total) * 100 : 0;
      const pctPrev = statsPrev.total > 0 ? (statsPrev.hadir / statsPrev.total) * 100 : 0;
      
      perbandingan = {
        bulanIni: isNaN(pctCurrent) ? 0 : Math.round(pctCurrent),
        bulanLalu: isNaN(pctPrev) ? 0 : Math.round(pctPrev),
        perubahan: isNaN(pctCurrent - pctPrev) ? 0 : Math.round(pctCurrent - pctPrev)
      };
    }

    // 8. Monitoring Guru
    let monitoringGuru = [];
    if (targetTahunId) {
      const classesQuery = `
        SELECT kt.id_kelas_tahun, km.nama_kelas, u.nama as nama_guru, u.id_user as id_guru
        FROM Kelas_Tahun kt
        JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
        LEFT JOIN Users u ON kt.wali_kelas = u.id_user
        WHERE kt.id_tahun = ?
      `;
      const classes = await db.prepare(classesQuery).all(targetTahunId) as any[];

      const getWeekdaysInPeriod = () => {
        let result = [];
        let d = new Date(targetDate);
        
        if (bulan) {
          const year = d.getFullYear();
          const monthIndex = parseInt(String(bulan)) - 1;
          const lastDay = new Date(year, monthIndex + 1, 0);
          const firstDay = new Date(year, monthIndex, 1);
          
          let current = new Date(firstDay);
          const today = new Date();
          const endLimit = (year === today.getFullYear() && monthIndex === today.getMonth()) ? today : lastDay;
          
          while (current <= endLimit) {
            const day = current.getDay();
            if (day !== 0 && day !== 6) {
              result.push(current.toISOString().split('T')[0]);
            }
            current.setDate(current.getDate() + 1);
          }
          return result.reverse(); // Newest first
        } else {
          // Default to past 30 days
          while (result.length < 30) {
            const day = d.getDay();
            if (day !== 0 && day !== 6) {
              result.push(d.toISOString().split('T')[0]);
            }
            d.setDate(d.getDate() - 1);
          }
          return result;
        }
      };

      const periodDays = getWeekdaysInPeriod();
      
      if (periodDays.length > 0) {
        let attendanceDatesQuery = `
          SELECT id_kelas_tahun, tanggal
          FROM Absensi
          WHERE id_tahun = ? AND tanggal >= ? AND tanggal <= ?
        `;
        const adParams = [targetTahunId, periodDays[periodDays.length - 1], periodDays[0]];
        
        if (bulan) {
          attendanceDatesQuery += " AND to_char(tanggal::date, 'MM') = ?";
          adParams.push(String(bulan).padStart(2, '0'));
        }
        
        attendanceDatesQuery += " GROUP BY id_kelas_tahun, tanggal";
        
        const attendanceDates = await db.prepare(attendanceDatesQuery).all(...adParams) as any[];

        monitoringGuru = classes.map(c => {
          const classDates = attendanceDates.filter(a => a.id_kelas_tahun === c.id_kelas_tahun).map(a => a.tanggal);
          
          let daysMissed = 0;
          let missedToday = false;
          
          // Check recent days for missing input
          const checkDays = periodDays.slice(0, 5); // Check up to last 5 days
          for (let i = 0; i < checkDays.length; i++) {
            if (!classDates.includes(checkDays[i])) {
              daysMissed++;
              if (i === 0) missedToday = true;
            } else {
              break; // Stop counting once we find a day they inputted
            }
          }
          
          let filledDays = 0;
          for (const d of periodDays) {
            if (classDates.includes(d)) filledDays++;
          }
          const consistency = periodDays.length > 0 ? Math.round((filledDays / periodDays.length) * 100) : 0;

          return {
            id_kelas_tahun: c.id_kelas_tahun,
            nama_kelas: c.nama_kelas,
            nama_guru: c.nama_guru || 'Belum Ada Wali Kelas',
            id_guru: c.id_guru,
            daysMissed,
            missedToday,
            consistency: isNaN(consistency) ? 0 : consistency
          };
        });
      }
    }

    // 9. Monitoring Jurnal
    let monitoringJurnal: any[] = [];
    if (targetTahunId) {
      const classesQuery = `
        SELECT kt.id_kelas_tahun, km.nama_kelas, u.nama as nama_guru, u.id_user as id_guru
        FROM Kelas_Tahun kt
        JOIN Kelas_Master km ON kt.id_kelas_master = km.id_kelas_master
        JOIN Users u ON kt.wali_kelas = u.id_user
        WHERE kt.id_tahun = ?
      `;
      const classes = await db.prepare(classesQuery).all(targetTahunId) as any[];

      const jurnalDatesQuery = `
        SELECT id_kelas_tahun, tanggal
        FROM Jurnal_Harian
        WHERE tanggal = ?
      `;
      const jurnalDates = await db.prepare(jurnalDatesQuery).all(targetDate) as any[];

      monitoringJurnal = classes.map(c => {
        const hasJurnal = jurnalDates.some(j => j.id_kelas_tahun === c.id_kelas_tahun);
        return {
          id_kelas_tahun: c.id_kelas_tahun,
          nama_kelas: c.nama_kelas,
          nama_guru: c.nama_guru,
          id_guru: c.id_guru,
          hasJurnal
        };
      }).filter(c => !c.hasJurnal);
    }

    res.json({
      totalSiswa: totalSiswa.count,
      persentaseKehadiran,
      tidakHadir,
      komposisi: { hadir, sakit, izin, alpha },
      trend: trendQuery,
      kelasStats: kelasQuery,
      siswaTidakHadir,
      notifikasi: {
        alpha: notifAlpha,
        izin: notifIzin
      },
      perbandingan,
      monitoringGuru,
      monitoringJurnal
    });
  });

  app.get("/api/kepala-sekolah", async (req, res) => {
    const kepsek = await db.prepare("SELECT nama, nip FROM Users WHERE role = 'kepala_sekolah' AND status = 'Aktif' LIMIT 1").get();
    res.json(kepsek || { nama: '', nip: '' });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", async (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(3000, "0.0.0.0", () => {
    console.log("Server running on http://0.0.0.0:3000");
  });
}

startServer();

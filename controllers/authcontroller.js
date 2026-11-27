


//  NEW CODE - CRUD LENGKAP

const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) throw new Error('JWT_SECRET belum diset di .env');

const salt_rounds = 10;

module.exports = {
  // POST /api/auth/register
 register: (req, res, next) => {
    const { nama, username, email, password, no_hp, no_identitas, role: reqRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'email & password wajib' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'password minimal 6 karakter' });
    }

    // JIKA PENDAFTARAN DARI HALAMAN ADMIN (role === 'admin' atau 'super_admin') -> MASUK KE TABEL ADMIN
    if (reqRole === 'admin' || reqRole === 'super_admin') {
      pool.query('SELECT * FROM admin WHERE email = ?', [email], (errCheck, existingAdmin) => {
        if (errCheck) return next(errCheck);
        if (existingAdmin.length > 0) {
          return res.status(400).json({ message: 'Email admin sudah terdaftar' });
        }

        bcrypt.hash(password, salt_rounds, (errHash, hashed) => {
          if (errHash) return next(errHash);

          const adminUsername = username || nama;
          pool.query(
            'INSERT INTO admin (username, password, email, role) VALUES (?, ?, ?, ?)',
            [adminUsername, hashed, email, reqRole],
            (errInsert, resultAdmin) => {
              if (errInsert) return next(errInsert);

              return res.status(201).json({
                message: 'Akun admin berhasil ditambahkan ke tabel admin',
                id_user: resultAdmin.insertId,
                username: adminUsername,
                email,
                role: reqRole,
              });
            }
          );
        });
      });
      return; // Hentikan proses agar tidak lanjut masuk ke tabel user & tamu
    }

    // JIKA PENDAFTARAN USER / CUSTOMER BIASA -> MASUK KE TABEL USER & TAMU
    pool.query('SELECT * FROM user WHERE email = ?', [email], (err, existing) => {
      if (err) return next(err);
      if (existing.length > 0) {
        return res.status(400).json({ message: 'Email sudah terdaftar' });
      }

      bcrypt.hash(password, salt_rounds, (errHash, hashed) => {
        if (errHash) return next(errHash);

        const role = 'customer';
        pool.query(
          'INSERT INTO user (nama, email, password, role, create_at) VALUES (?, ?, ?, ?, ?)',
          [nama, email, hashed, role, new Date()],
          (errUser, resultUser) => {
            if (errUser) return next(errUser);

            const insertedId = resultUser.insertId;

            pool.query(
              'INSERT INTO tamu (id_tamu, nama_lengkap, no_identitas, email, no_hp) VALUES (?, ?, ?, ?, ?)',
              [
                insertedId,
                nama ?? null,
                no_identitas ?? null,
                email ?? null,
                no_hp ?? null,
              ],
              (errTamu, resultTamu) => {
                if (errTamu) return next(errTamu);

                return res.status(201).json({
                  message: 'Registrasi berhasil',
                  id_user: insertedId,
                  id_tamu: resultTamu.insertId,
                  email,
                  nama,
                  role,
                });
              }
            );
          }
        );
      });
    });
  },

  // POST /api/auth/login
  login: (req, res, next) => {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'email dan password wajib' });
    }

    // Fungsi bantuan untuk validasi password (mendukung bcrypt & plain-text) & kirim token
    const verifyAndRespond = (account, defaultRole) => {
      const sendSuccess = () => {
        const userRole = account.role || defaultRole;
        const userName = account.nama || account.username || 'Admin';
        const payload = { id: account.id_user, email: account.email, role: userRole };
        const token = jwt.sign(payload, jwtSecret, { expiresIn: '1d' });

        return res.json({
          message: 'login berhasil',
          token,
          user: {
            id_user: account.id_user,
            email: account.email,
            nama: userName,
            role: userRole,
          },
        });
      };

      // Cek apakah password di database sudah di-hash bcrypt ($2a$ / $2b$) atau masih teks biasa
      if (account.password && (account.password.startsWith('$2a$') || account.password.startsWith('$2b$'))) {
        bcrypt.compare(password, account.password, (errCompare, match) => {
          if (errCompare) return next(errCompare);
          if (!match) {
            return res.status(401).json({ message: 'Email atau password salah' });
          }
          return sendSuccess();
        });
      } else {
        if (password !== account.password) {
          return res.status(401).json({ message: 'Email atau password salah' });
        }
        return sendSuccess();
      }
    };

    // 1. Cek di tabel user terlebih dahulu
    pool.query('SELECT * FROM user WHERE email = ?', [email], (err, rows) => {
      if (err) return next(err);

      if (rows.length > 0) {
        return verifyAndRespond(rows[0], 'tamu');
      }

      // 2. Jika tidak ketemu di tabel user, lanjut cek di tabel admin
      pool.query('SELECT * FROM admin WHERE email = ?', [email], (errAdmin, adminRows) => {
        if (errAdmin) return next(errAdmin);

        if (adminRows.length === 0) {
          return res.status(401).json({ message: 'Email atau password salah' });
        }

        return verifyAndRespond(adminRows[0], 'admin');
      });
    });
  },

  // ============================================================
  // GET /api/auth/users  -> Ambil semua user (GET ALL)
  // ============================================================
  getAllUsers: (req, res, next) => {
    const query = `
      SELECT 
        u.id_user,
        u.nama,
        u.email,
        u.role,
        u.create_at,
        t.id_tamu,
        t.no_identitas,
        t.no_hp
      FROM user u
      LEFT JOIN tamu t ON t.id_tamu = u.id_user
      ORDER BY u.id_user ASC
    `;

    pool.query(query, (err, rows) => {
      if (err) return next(err);

      return res.json({
        message: 'Data user berhasil diambil',
        total: rows.length,
        data: rows
      });
    });
  },

  // ============================================================
  // GET /api/auth/users/:id  -> Ambil satu user berdasarkan ID
  // ============================================================
  getUserById: (req, res, next) => {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: 'id wajib diisi' });
    }

    const query = `
      SELECT 
        u.id_user,
        u.nama,
        u.email,
        u.role,
        u.create_at,
        t.id_tamu,
        t.no_identitas,
        t.no_hp
      FROM user u
      LEFT JOIN tamu t ON t.id_tamu = u.id_user
      WHERE u.id_user = ?
    `;

    pool.query(query, [id], (err, rows) => {
      if (err) return next(err);

      if (rows.length === 0) {
        return res.status(404).json({ message: 'User tidak ditemukan' });
      }

      return res.json({
        message: 'Detail user berhasil diambil',
        data: rows[0]
      });
    });
  },

  // ============================================================
  // PUT /api/auth/users/:id  -> Update data user & tamu
  // ============================================================
  updateUser: (req, res, next) => {
    const { id } = req.params;
    const { nama, email, role, no_hp, no_identitas } = req.body;

    // Validasi minimal nama & email diisi
    if (!nama || !email) {
      return res.status(400).json({ message: 'Nama dan email wajib diisi' });
    }

    // 1. Update tabel user
    const queryUser = 'UPDATE user SET nama = ?, email = ?, role = ? WHERE id_user = ?';
    const roleValue = role ? role : 'customer'; // Default role jika tidak dikirim

    pool.query(queryUser, [nama, email, roleValue, id], (err, resultUser) => {
      if (err) return next(err);
      
      if (resultUser.affectedRows === 0) {
        return res.status(404).json({ message: 'User tidak ditemukan' });
      }

      // 2. Update tabel tamu (menggunakan COALESCE agar data lama tidak terhapus jika field kosong)
      const queryTamu = `
        UPDATE tamu 
        SET nama_lengkap = ?, email = ?, no_hp = COALESCE(?, no_hp), no_identitas = COALESCE(?, no_identitas) 
        WHERE id_tamu = ?
      `;

      pool.query(queryTamu, [nama, email, no_hp, no_identitas, id], (errTamu, resultTamu) => {
        if (errTamu) return next(errTamu); 

        return res.json({
          message: 'Data user berhasil diupdate',
          data: {
            id_user: id,
            nama,
            email,
            role: roleValue,
            no_hp: no_hp || 'Tidak diubah',
            no_identitas: no_identitas || 'Tidak diubah'
          }
        });
      });
    });
  },

  // ============================================================
  // DELETE /api/auth/users/:id  -> Hapus user & tamu
  // ============================================================
  deleteUser: (req, res, next) => {
    const { id } = req.params;

    // 1. Hapus data di tabel tamu terlebih dahulu (menghindari error Foreign Key)
    const queryDeleteTamu = 'DELETE FROM tamu WHERE id_tamu = ?';
    
    pool.query(queryDeleteTamu, [id], (errTamu, resultTamu) => {
      if (errTamu) return next(errTamu);

      // 2. Setelah tamu terhapus, hapus data di tabel user
      const queryDeleteUser = 'DELETE FROM user WHERE id_user = ?';
      
      pool.query(queryDeleteUser, [id], (errUser, resultUser) => {
        if (errUser) return next(errUser);
        
        if (resultUser.affectedRows === 0) {
          return res.status(404).json({ message: 'User tidak ditemukan' });
        }

        return res.json({
          message: 'User dan data tamu berhasil dihapus'
        });
      });
    });
  }
};
const db = require('../config/db'); // Sesuaikan path import db Anda

// ==========================
// 1. CREATE (POST)
// ==========================
const createPembayaran = (req, res) => {
  const { id_reservasi, metode, jumlah_bayar, tanggal_bayar, status_verifikasi } = req.body;

  // Validasi input
  if (!id_reservasi || !metode || !jumlah_bayar || !tanggal_bayar || !status_verifikasi) {
    return res.status(400).json({ status: 'error', message: 'Semua field wajib diisi' });
  }

  const sql = `INSERT INTO pembayaran 
    (id_reservasi, metode, jumlah_bayar, tanggal_bayar, status_verifikasi) 
    VALUES (?, ?, ?, ?, ?)`;

  db.query(sql, [id_reservasi, metode, jumlah_bayar, tanggal_bayar, status_verifikasi], (err, result) => {
    if (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
    res.status(201).json({
      status: 'success',
      message: 'Pembayaran berhasil ditambahkan',
      data: { id_pembayaran: result.insertId, ...req.body }
    });
  });
};

// ==========================
// 2. READ ALL (GET)
// ==========================
const getAllPembayaran = (req, res) => {
  const sql = 'SELECT * FROM pembayaran';
  
  db.query(sql, (err, results) => {
    if (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
    res.status(200).json({
      status: 'success',
      total_data: results.length,
      data: results
    });
  });
};

// ==========================
// 3. READ BY ID (GET)
// ==========================
const getPembayaranById = (req, res) => {
  const { id } = req.params;
  const sql = 'SELECT * FROM pembayaran WHERE id_pembayaran = ?';

  db.query(sql, [id], (err, results) => {
    if (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
    if (results.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Data pembayaran tidak ditemukan' });
    }
    res.status(200).json({ status: 'success', data: results[0] });
  });
};

// ==========================
// 4. UPDATE (PUT)
// ==========================
const updatePembayaran = (req, res) => {
  const id = parseInt(req.params.id, 10);

  if (isNaN(id)) {
    return res.status(400).json({ status: 'error', message: 'ID pembayaran tidak valid' });
  }

  const { id_reservasi, metode, jumlah_bayar, tanggal_bayar, status_verifikasi } = req.body;
  
  const fields = [];
  const values = [];

  // Hanya tambahkan kolom ke query SQL JIKA datanya dikirim di req.body
  if (id_reservasi !== undefined) { fields.push('id_reservasi = ?'); values.push(id_reservasi); }
  if (metode !== undefined) { fields.push('metode = ?'); values.push(metode); }
  if (jumlah_bayar !== undefined) { fields.push('jumlah_bayar = ?'); values.push(jumlah_bayar); }
  if (tanggal_bayar !== undefined) { fields.push('tanggal_bayar = ?'); values.push(tanggal_bayar); }
  if (status_verifikasi !== undefined) { fields.push('status_verifikasi = ?'); values.push(status_verifikasi); }

  // Jika tidak ada parameter yang dikirim sama sekali
  if (fields.length === 0) {
    return res.status(400).json({ status: 'error', message: 'Tidak ada data pembayaran yang diubah' });
  }

  values.push(id);
  const sql = `UPDATE pembayaran SET ${fields.join(', ')} WHERE id_pembayaran = ?`;

  db.query(sql, values, (err, result) => {
    if (err) {
      console.error("Error updating pembayaran:", err);
      return res.status(500).json({ status: 'error', message: err.message });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ status: 'error', message: 'Data pembayaran tidak ditemukan' });
    }

    return res.status(200).json({ 
      status: 'success', 
      message: 'Pembayaran berhasil diupdate', 
      id_pembayaran: id 
    });
  });
};

// ==========================
// 5. DELETE (DELETE)
// ==========================
const deletePembayaran = (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM pembayaran WHERE id_pembayaran = ?';

  db.query(sql, [id], (err, result) => {
    if (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ status: 'error', message: 'Data pembayaran tidak ditemukan' });
    }
    res.status(200).json({ status: 'success', message: 'Pembayaran berhasil dihapus' });
  });
};

// Export semua fungsi agar bisa dipakai di routes
module.exports = {
  createPembayaran,
  getAllPembayaran,
  getPembayaranById,
  updatePembayaran,
  deletePembayaran
};
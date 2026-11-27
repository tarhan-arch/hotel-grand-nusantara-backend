// controllers/reservasiController.js
const pool = require('../config/db');

// ===================== HELPER =====================
// Fungsi untuk melempar error dengan pesan yang jelas
const fail = (connection, res, statusCode, message, errorDetail = null) => {
    return connection.rollback(() => {
        connection.release();
        console.error(` [createReservasi] ${message}`, errorDetail || '');
        return res.status(statusCode).json({
            message,
            ...(errorDetail ? { error: errorDetail.message || errorDetail } : {})
        });
    });
};

// ===================== CREATE RESERVASI =====================
const createReservasi = (req, res) => {
    const {
        id_tamu,
        id_tipe_kamar,
        id_kamar, // Tetap diterima sebagai cadangan jika frontend mengirimnya di field id_kamar
        tanggal_check_in,
        tanggal_check_out,
        total_biaya,
        metode,
        status_verifikasi,
        status_reservasi
    } = req.body;

    // Ambil ID tipe kamar (prioritaskan id_tipe_kamar, jika kosong pakai id_kamar dari frontend)
    const targetTipeId = id_tipe_kamar || id_kamar;

    // --- 1. VALIDASI INPUT ---
    if (!id_tamu || !targetTipeId || !tanggal_check_in || !tanggal_check_out) {
        return res.status(400).json({
            message: "Data tidak lengkap. Pastikan id_tamu, id_tipe_kamar, tanggal_check_in, dan tanggal_check_out terisi."
        });
    }

    const idTamuNum = Number(id_tamu);
    const idTipeKamarNum = Number(targetTipeId);
    const totalBiayaNum = Number(total_biaya || 0);

    if (!Number.isInteger(idTamuNum) || idTamuNum <= 0) {
        return res.status(400).json({ message: "id_tamu harus berupa angka positif." });
    }
    if (!Number.isInteger(idTipeKamarNum) || idTipeKamarNum <= 0) {
        return res.status(400).json({ message: "id_tipe_kamar harus berupa angka positif." });
    }
    if (isNaN(totalBiayaNum) || totalBiayaNum < 0) {
        return res.status(400).json({ message: "total_biaya harus berupa angka >= 0." });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(tanggal_check_in) || !dateRegex.test(tanggal_check_out)) {
        return res.status(400).json({
            message: "Format tanggal harus YYYY-MM-DD (contoh: 2026-11-20)."
        });
    }

    // --- 2. AMBIL KONEKSI UNTUK TRANSACTION ---
    pool.getConnection((err, connection) => {
        if (err) {
            console.error(" Gagal ambil koneksi dari pool:", err);
            return res.status(500).json({ message: "Gagal terhubung ke database" });
        }

        // --- 3. MULAI TRANSACTION ---
        connection.beginTransaction((errTrx) => {
            if (errTrx) {
                connection.release();
                console.error(" Gagal beginTransaction:", errTrx);
                return res.status(500).json({ message: "Gagal memulai transaksi" });
            }

            // --- 3B. CARI KAMAR TERSEDIA SECARA ACAK SESUAI TIPE KAMAR ---
            const queryCariKamar = `
                SELECT id_kamar, nomor_kamar 
                FROM kamar 
                WHERE id_tipe_kamar = ? 
                  AND LOWER(status) = 'tersedia'
                ORDER BY RAND() 
                LIMIT 1
            `;

            connection.query(queryCariKamar, [idTipeKamarNum], (errCari, kamarRows) => {
                if (errCari) {
                    return fail(connection, res, 500, "Gagal mencari ketersediaan kamar", errCari);
                }

                if (kamarRows.length === 0) {
                    return fail(
                        connection,
                        res,
                        400,
                        "Maaf, semua unit kamar untuk tipe ini sedang penuh atau tidak tersedia."
                    );
                }

                const kamarTerpilih = kamarRows[0];
                const idKamarNum = kamarTerpilih.id_kamar;

                // --- 4. INSERT KE TABEL reservasi ---
                const queryReservasi = `
                    INSERT INTO reservasi 
                    (id_tamu, id_kamar, tanggal_check_in, tanggal_check_out, total_biaya, status_reservasi) 
                    VALUES (?, ?, ?, ?, ?, ?)
                `;
                const valuesReservasi = [
                    idTamuNum,
                    idKamarNum,
                    tanggal_check_in,
                    tanggal_check_out,
                    totalBiayaNum,
                    status_reservasi || 'pending'
                ];

                connection.query(queryReservasi, valuesReservasi, (errReservasi, resultReservasi) => {
                    if (errReservasi) {
                        return fail(connection, res, 500, "Gagal membuat reservasi", errReservasi);
                    }

                    const newReservasiId = resultReservasi.insertId;
                    console.log(" INSERT reservasi sukses. insertId =", newReservasiId, "| Kamar:", kamarTerpilih.nomor_kamar);

                    if (!newReservasiId) {
                        return fail(connection, res, 500, "Insert reservasi tidak menghasilkan ID. Cek struktur tabel reservasi.");
                    }

                    // --- 5. INSERT KE TABEL pembayaran ---
                    const queryPembayaran = `
                        INSERT INTO pembayaran 
                        (id_reservasi, metode, status_verifikasi, jumlah_bayar, tanggal_bayar) 
                        VALUES (?, ?, ?, ?, NOW())
                    `;
                    const valuesPembayaran = [
                        newReservasiId,
                        metode || 'transfer',
                        status_verifikasi || 'pending',
                        totalBiayaNum
                    ];

                    connection.query(queryPembayaran, valuesPembayaran, (errPembayaran, resultPembayaran) => {
                        if (errPembayaran) {
                            return fail(connection, res, 500, "Gagal mencatat pembayaran. Reservasi dibatalkan.", errPembayaran);
                        }

                        // --- 5B. UBAH STATUS KAMAR TERPILIH MENJADI 'terisi' ---
                        connection.query(
                            "UPDATE kamar SET status = 'terisi' WHERE id_kamar = ?",
                            [idKamarNum],
                            (errUpdateKamar) => {
                                if (errUpdateKamar) {
                                    return fail(connection, res, 500, "Gagal memperbarui status kamar.", errUpdateKamar);
                                }

                                // --- 6. COMMIT ---
                                connection.commit((errCommit) => {
                                    if (errCommit) {
                                        return fail(connection, res, 500, "Gagal menyimpan transaksi (commit)", errCommit);
                                    }

                                    connection.release();

                                    return res.status(201).json({
                                        message: "Reservasi dan pembayaran berhasil dibuat!",
                                        data: {
                                            id_reservasi: newReservasiId,
                                            id_pembayaran: resultPembayaran.insertId,
                                            id_tamu: idTamuNum,
                                            id_kamar: idKamarNum,
                                            nomor_kamar: kamarTerpilih.nomor_kamar,
                                            id_tipe_kamar: idTipeKamarNum,
                                            tanggal_check_in,
                                            tanggal_check_out,
                                            total_biaya: totalBiayaNum,
                                            metode: metode || 'transfer',
                                            status_reservasi: status_reservasi || 'pending'
                                        }
                                    });
                                });
                            }
                        );
                    });
                });
            });
        });
    });
};

// --- ENDPOINT 2: GET /api/reservasi/user/:userId ---
const getReservasiByUser = (req, res) => {
    const { userId } = req.params;
    const query = `SELECT * FROM reservasi WHERE id_tamu = ?`;

    pool.query(query, [userId], (err, rows) => {
        if (err) {
            console.error("Error fetching reservasi by user:", err);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: err.message });
        }
        res.status(200).json({
            message: `Daftar reservasi untuk user ID ${userId}`,
            total_data: rows.length,
            data: rows
        });
    });
};

// --- ENDPOINT 3: GET /api/reservasi ---
const getAllReservasi = (req, res) => {
    // Join ke tabel pembayaran, tamu, kamar, dan tipe_kamar
    // MENGGUNAKAN CODE BARU 
    const query = `
        SELECT 
            r.*, 
            p.status_verifikasi, 
            p.metode,
            t.nama_lengkap,
            k.nomor_kamar,
            tk.nama_tipe
        FROM reservasi r
        LEFT JOIN pembayaran p ON r.id_reservasi = p.id_reservasi
        LEFT JOIN tamu t ON r.id_tamu = t.id_tamu
        LEFT JOIN kamar k ON r.id_kamar = k.id_kamar
        LEFT JOIN tipe_kamar tk ON k.id_tipe_kamar = tk.id_tipe_kamar
        ORDER BY r.id_reservasi DESC
    `;

    pool.query(query, (err, rows) => {
        if (err) {
            console.error("Error fetching all reservasi:", err);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: err.message });
        }
        res.status(200).json({
            message: "Daftar semua reservasi",
            total_data: rows.length,
            data: rows
        });
    });
};

// --- ENDPOINT 4: PUT /api/reservasi/:id ---
const updateReservasi = (req, res) => {
    const id = parseInt(req.params.id, 10);

    if (isNaN(id)) {
        return res.status(400).json({ message: "ID reservasi tidak valid" });
    }

    const { id_tamu, id_kamar, tanggal_check_in, tanggal_check_out, total_biaya, status_reservasi } = req.body;
    const fields = [];
    const values = [];

    if (id_tamu !== undefined) { fields.push('id_tamu = ?'); values.push(id_tamu); }
    if (id_kamar !== undefined) { fields.push('id_kamar = ?'); values.push(id_kamar); }
    if (tanggal_check_in !== undefined) { fields.push('tanggal_check_in = ?'); values.push(tanggal_check_in); }
    if (tanggal_check_out !== undefined) { fields.push('tanggal_check_out = ?'); values.push(tanggal_check_out); }
    if (total_biaya !== undefined) { fields.push('total_biaya = ?'); values.push(total_biaya); }
    if (status_reservasi !== undefined) { fields.push('status_reservasi = ?'); values.push(status_reservasi); }

    if (fields.length === 0) {
        return res.status(400).json({ message: 'Tidak ada data yang di ubah' });
    }

    values.push(id);
    const query = `UPDATE reservasi SET ${fields.join(', ')} WHERE id_reservasi = ?`;

    pool.query(query, values, (err, result) => {
        if (err) {
            console.error("Error updating reservasi:", err);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: err.message });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Reservasi tidak ditemukan' });
        }

        res.status(200).json({ message: 'Reservasi berhasil diperbarui', id_reservasi: id });
    });
};

// --- ENDPOINT 5: DELETE /api/reservasi/:id ---
const deleteReservasi = (req, res) => {
    const id = parseInt(req.params.id, 10);

    if (isNaN(id)) {
        return res.status(400).json({ message: "ID reservasi tidak valid" });
    }

    const query = 'DELETE FROM reservasi WHERE id_reservasi = ?';

    pool.query(query, [id], (err, result) => {
        if (err) {
            console.error("Error deleting reservasi:", err);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: err.message });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Reservasi tidak ditemukan' });
        }

        res.status(200).json({ message: 'Reservasi berhasil dihapus' });
    });
};

module.exports = {
    createReservasi,
    getReservasiByUser,
    getAllReservasi,
    updateReservasi,
    deleteReservasi
};
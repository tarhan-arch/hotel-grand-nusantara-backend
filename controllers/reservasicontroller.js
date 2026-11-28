// controllers/reservasicontroller.js
const pool = require('../config/db');

// ===================== HELPER =====================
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

// ===================== 1. CREATE RESERVASI =====================
const createReservasi = (req, res) => {
    const {
        id_tamu,
        id_tipe_kamar,
        id_kamar,
        tanggal_check_in,
        tanggal_check_out,
        total_biaya,
        metode,
        status_verifikasi,
        status_reservasi
    } = req.body;

    const targetTipeId = id_tipe_kamar || id_kamar;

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

    pool.getConnection((err, connection) => {
        if (err) {
            console.error(" Gagal ambil koneksi dari pool:", err);
            return res.status(500).json({ message: "Gagal terhubung ke database" });
        }

        connection.beginTransaction((errTrx) => {
            if (errTrx) {
                connection.release();
                console.error(" Gagal beginTransaction:", errTrx);
                return res.status(500).json({ message: "Gagal memulai transaksi" });
            }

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

                    if (!newReservasiId) {
                        return fail(connection, res, 500, "Insert reservasi tidak menghasilkan ID.");
                    }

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

                        connection.query(
                            "UPDATE kamar SET status = 'terisi' WHERE id_kamar = ?",
                            [idKamarNum],
                            (errUpdateKamar) => {
                                if (errUpdateKamar) {
                                    return fail(connection, res, 500, "Gagal memperbarui status kamar.", errUpdateKamar);
                                }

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

// ===================== 2. GET RESERVASI BY USER =====================
const getReservasiByUser = (req, res) => {
    const { userId } = req.params;
    const query = `
        SELECT 
            r.*, 
            p.status_verifikasi, 
            p.metode,
            k.nomor_kamar,
            tk.nama_tipe
        FROM reservasi r
        LEFT JOIN pembayaran p ON r.id_reservasi = p.id_reservasi
        LEFT JOIN kamar k ON r.id_kamar = k.id_kamar
        LEFT JOIN tipe_kamar tk ON k.id_tipe_kamar = tk.id_tipe_kamar
        WHERE r.id_tamu = ?
        ORDER BY r.id_reservasi DESC
    `;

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

// ===================== 3. GET ALL RESERVASI =====================
const getAllReservasi = (req, res) => {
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

// ===================== 4. UPDATE RESERVASI =====================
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
        return res.status(400).json({ message: 'Tidak ada data yang diubah' });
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

        const statusLower = String(status_reservasi || '').toLowerCase();
        if (['cancelled', 'dibatalkan', 'check_out'].includes(statusLower)) {
            pool.query('SELECT id_kamar FROM reservasi WHERE id_reservasi = ?', [id], (errSelect, rows) => {
                if (errSelect || rows.length === 0 || !rows[0].id_kamar) {
                    return res.status(200).json({ message: 'Reservasi berhasil diperbarui', id_reservasi: id });
                }

                pool.query("UPDATE kamar SET status = 'tersedia' WHERE id_kamar = ?", [rows[0].id_kamar], (errKamar) => {
                    if (errKamar) {
                        console.error("Gagal mengembalikan status kamar:", errKamar);
                    }
                    return res.status(200).json({
                        message: 'Reservasi diperbarui dan status kamar dikembalikan menjadi tersedia',
                        id_reservasi: id
                    });
                });
            });
        } else {
            return res.status(200).json({ message: 'Reservasi berhasil diperbarui', id_reservasi: id });
        }
    });
};

// ===================== 5. DELETE RESERVASI =====================
const deleteReservasi = (req, res) => {
    const id = parseInt(req.params.id, 10);

    if (isNaN(id)) {
        return res.status(400).json({ message: "ID reservasi tidak valid" });
    }

    pool.getConnection((err, connection) => {
        if (err) {
            return res.status(500).json({ message: "Gagal terhubung ke database" });
        }

        connection.beginTransaction((errTrx) => {
            if (errTrx) {
                connection.release();
                return res.status(500).json({ message: "Gagal memulai transaksi hapus" });
            }

            connection.query('SELECT id_kamar FROM reservasi WHERE id_reservasi = ?', [id], (errFind, rows) => {
                if (errFind) {
                    return fail(connection, res, 500, "Gagal memeriksa data reservasi", errFind);
                }

                if (rows.length === 0) {
                    connection.release();
                    return res.status(404).json({ message: 'Reservasi tidak ditemukan' });
                }

                const kamarId = rows[0].id_kamar;

                connection.query('DELETE FROM pembayaran WHERE id_reservasi = ?', [id], (errDelPay) => {
                    if (errDelPay) {
                        return fail(connection, res, 500, "Gagal menghapus riwayat pembayaran", errDelPay);
                    }

                    connection.query('DELETE FROM reservasi WHERE id_reservasi = ?', [id], (errDelRes) => {
                        if (errDelRes) {
                            return fail(connection, res, 500, "Gagal menghapus riwayat reservasi", errDelRes);
                        }

                        const finishCommit = () => {
                            connection.commit((errCommit) => {
                                if (errCommit) {
                                    return fail(connection, res, 500, "Gagal menyelesaikan penghapusan riwayat", errCommit);
                                }
                                connection.release();
                                return res.status(200).json({ message: 'Riwayat reservasi berhasil dihapus' });
                            });
                        };

                        if (kamarId) {
                            connection.query("UPDATE kamar SET status = 'tersedia' WHERE id_kamar = ?", [kamarId], (errUpd) => {
                                if (errUpd) {
                                    return fail(connection, res, 500, "Gagal mengembalikan status kamar", errUpd);
                                }
                                finishCommit();
                            });
                        } else {
                            finishCommit();
                        }
                    });
                });
            });
        });
    });
};

module.exports = {
    createReservasi,
    getReservasiByUser,
    getAllReservasi,
    updateReservasi,
    deleteReservasi
};
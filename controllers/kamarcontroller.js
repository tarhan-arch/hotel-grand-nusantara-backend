// controllers/kamarcontroller.js
const db = require('../config/db'); 

// ==========================================
// 1. CREATE (POST)
// ==========================================
const createKamar = (req, res) => {
    const { id_hotel, id_tipe_kamar, nomor_kamar, status } = req.body;

    if (!id_hotel || !id_tipe_kamar || !nomor_kamar) {
        return res.status(400).json({
            message: "Data tidak lengkap. id_hotel, id_tipe_kamar, dan nomor_kamar wajib diisi."
        });
    }

    const query = "INSERT INTO kamar (id_hotel, id_tipe_kamar, nomor_kamar, status) VALUES (?, ?, ?, ?)";
    const values = [id_hotel, id_tipe_kamar, nomor_kamar, status || 'tersedia'];

    db.query(query, values, (error, result) => {
        if (error) {
            console.error("Gagal menambahkan kamar:", error);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: error.message });
        }

        res.status(201).json({
            message: "Kamar berhasil ditambahkan",
            data: {
                id_kamar: result.insertId,
                id_hotel,
                id_tipe_kamar,
                nomor_kamar,
                status: status || 'tersedia'
            }
        });
    });
};

// ==========================================
// 2. GET ALL (GET)
// ==========================================
const getAllKamar = (req, res) => {
    // Hanya select dari tabel kamar saja
    const query = "SELECT * FROM kamar ORDER BY id_kamar DESC";

    db.query(query, (error, results) => {
        if (error) {
            console.error("Gagal mengambil data kamar:", error);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: error.message });
        }

        res.status(200).json({
            message: "Berhasil mengambil semua data kamar",
            total: results.length,
            data: results
        });
    });
};

// ==========================================
// 3. GET BY ID (GET)
// ==========================================
const getKamarById = (req, res) => {
    const { id } = req.params;
    
    // Hanya select dari tabel kamar saja
    const query = "SELECT * FROM kamar WHERE id_kamar = ?";

    db.query(query, [id], (error, results) => {
        if (error) {
            console.error("Gagal mengambil data kamar:", error);
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: error.message });
        }

        if (results.length === 0) {
            return res.status(404).json({ message: `Kamar dengan ID ${id} tidak ditemukan` });
        }

        res.status(200).json({
            message: "Berhasil mengambil data kamar",
            data: results[0]
        });
    });
};

// ==========================================
// 4. UPDATE (PUT)
// ==========================================
const updateKamar = (req, res) => {
    const { id } = req.params;
    const { id_hotel, id_tipe_kamar, nomor_kamar, status } = req.body;

    if (!id_hotel || !id_tipe_kamar || !nomor_kamar) {
        return res.status(400).json({
            message: "Data tidak lengkap. id_hotel, id_tipe_kamar, dan nomor_kamar wajib diisi."
        });
    }

    // Cek dulu apakah ID kamar ada
    db.query('SELECT id_kamar FROM kamar WHERE id_kamar = ?', [id], (err, checkResult) => {
        if (err) {
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: err.message });
        }

        if (checkResult.length === 0) {
            return res.status(404).json({ message: `Kamar dengan ID ${id} tidak ditemukan` });
        }

        const updateQuery = "UPDATE kamar SET id_hotel = ?, id_tipe_kamar = ?, nomor_kamar = ?, status = ? WHERE id_kamar = ?";
        const updateValues = [id_hotel, id_tipe_kamar, nomor_kamar, status || 'tersedia', id];

        db.query(updateQuery, updateValues, (error, result) => {
            if (error) {
                console.error("Gagal mengupdate kamar:", error);
                return res.status(500).json({ message: "Terjadi kesalahan pada server", error: error.message });
            }

            res.status(200).json({
                message: "Kamar berhasil diperbarui",
                data: {
                    id_kamar: parseInt(id),
                    id_hotel,
                    id_tipe_kamar,
                    nomor_kamar,
                    status: status || 'tersedia'
                }
            });
        });
    });
};

// ==========================================
// 5. DELETE (DELETE)
// ==========================================
const deleteKamar = (req, res) => {
    const { id } = req.params;

    db.query('SELECT id_kamar FROM kamar WHERE id_kamar = ?', [id], (err, checkResult) => {
        if (err) {
            return res.status(500).json({ message: "Terjadi kesalahan pada server", error: err.message });
        }

        if (checkResult.length === 0) {
            return res.status(404).json({ message: `Kamar dengan ID ${id} tidak ditemukan` });
        }

        db.query('DELETE FROM kamar WHERE id_kamar = ?', [id], (error, result) => {
            if (error) {
                console.error("Gagal menghapus kamar:", error);
                return res.status(500).json({ message: "Terjadi kesalahan pada server", error: error.message });
            }

            res.status(200).json({
                message: `Kamar dengan ID ${id} berhasil dihapus`
            });
        });
    });
};

module.exports = {
    createKamar,
    getAllKamar,
    getKamarById,
    updateKamar,
    deleteKamar
};
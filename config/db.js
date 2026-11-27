require('dotenv').config();
const mysql = require('mysql2');

const dbHost = process.env.DB_HOST || 'localhost';

const pool = mysql.createPool({
    host: dbHost,
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hotel_db',
    ssl: dbHost !== 'localhost' ? { rejectUnauthorized: false } : undefined,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Tes koneksi (opsional, tapi bagus untuk memastikan)
pool.getConnection((err, connection) => {
    if (err) {
        console.error(' Gagal konek ke database:', err.message);
        return;
    }
    console.log(' Berhasil konek ke database MySQL!');
    connection.release(); // WAJIB dilepas kembali ke pool
});

module.exports = pool; // Export objek pool, bukan connection
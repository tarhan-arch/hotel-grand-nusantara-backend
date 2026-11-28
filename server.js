// server.js
require('dotenv').config();
const express = require('express');
const app = express();
const cors = require('cors');

// 1. Middleware global
app.use(cors());
app.use(express.json());

// Cek status server saat link utama dibuka di browser
app.get('/', (req, res) => {
    res.send('API Backend Hotel Grand Nusantara Berjalan Normal!');
});

// 2. Panggil routes
const authRoutes = require('./routes/authroutes');
const reservasiRoutes = require('./routes/reservasiroutes');
const kamarRoutes = require('./routes/kamarroutes');
const pembayaranRoutes = require('./routes/pembayaranroutes');
const adminRoutes = require('./routes/adminroutes');
const laporanRoutes = require('./routes/laporanroutes');
const tipe_kamarRoutes = require('./routes/tipe_kamarroutes');
const tamuRoutes = require('./routes/tamuroutes');

// 3. Daftarkan Routes ke Endpoint
app.use('/api/auth', authRoutes);
app.use('/api/reservasi', reservasiRoutes);
app.use('/api/kamar', kamarRoutes);
app.use('/api/pembayaran', pembayaranRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/laporan', laporanRoutes);
app.use('/api/tipe_kamar', tipe_kamarRoutes);
app.use('/api/tamu', tamuRoutes);

// 4. Basic error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// 5. Jalankan Server di lokal, dan export app untuk Vercel
const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server berjalan pada port ${PORT}`);
    });
}

module.exports = app;
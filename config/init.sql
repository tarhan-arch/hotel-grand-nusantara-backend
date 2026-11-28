CREATE DATABASE IF NOT EXISTS hotel_db;
USE hotel_db;

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

CREATE TABLE IF NOT EXISTS `admin` (
  `id_user` int NOT NULL AUTO_INCREMENT,
  `username` varchar(30) NOT NULL,
  `password` varchar(30) NOT NULL,
  `email` varchar(50) DEFAULT NULL,
  `role` varchar(30) NOT NULL DEFAULT 'admin',
  PRIMARY KEY (`id_user`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `admin` (`id_user`, `username`, `password`, `email`, `role`) VALUES
(1, 'alvin', 'secret123', 'alvin@gmail.com', 'admin'),
(2, 'rezkyr', 'rezk12', 'rezkyr@gmail.com', 'admin'),
(3, 'raka_super', 'super123', 'raka_super@gmail.com', 'super_admin');

CREATE TABLE IF NOT EXISTS `tipe_kamar` (
  `id_tipe_kamar` int NOT NULL AUTO_INCREMENT,
  `nama_tipe` varchar(50) NOT NULL,
  `harga` decimal(10,0) NOT NULL,
  `kapasitas` tinyint NOT NULL,
  PRIMARY KEY (`id_tipe_kamar`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `tipe_kamar` (`id_tipe_kamar`, `nama_tipe`, `harga`, `kapasitas`) VALUES
(1, 'Standard Room', 500000, 2),
(2, 'Grand Superior Room', 1200000, 2),
(3, 'Premier Deluxe Room', 1800000, 3),
(4, 'Executive Club Room', 2700000, 3),
(5, 'Luxury Ocean Suite', 4500000, 4),
(6, 'The Royal Presidential Suite', 15000000, 4);

CREATE TABLE IF NOT EXISTS `kamar` (
  `id_kamar` int NOT NULL AUTO_INCREMENT,
  `id_hotel` int NOT NULL,
  `id_tipe_kamar` int NOT NULL,
  `nomor_kamar` varchar(15) NOT NULL,
  `status` enum('tersedia','terisi','maintenance') NOT NULL DEFAULT 'tersedia',
  PRIMARY KEY (`id_kamar`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `kamar` (`id_hotel`, `id_tipe_kamar`, `nomor_kamar`, `status`) VALUES
(1, 1, '101', 'tersedia'),
(1, 1, '102', 'tersedia'),
(1, 2, '201', 'tersedia'),
(1, 2, '202', 'tersedia'),
(1, 3, '301', 'tersedia'),
(1, 3, '302', 'tersedia'),
(1, 4, '401', 'tersedia'),
(1, 4, '402', 'tersedia'),
(1, 5, '501', 'tersedia'),
(1, 5, '502', 'tersedia'),
(1, 6, '601', 'tersedia'),
(1, 6, '602', 'tersedia');

CREATE TABLE IF NOT EXISTS `tamu` (
  `id_tamu` int NOT NULL AUTO_INCREMENT,
  `nama_lengkap` varchar(30) DEFAULT NULL,
  `no_identitas` varchar(30) DEFAULT NULL,
  `email` varchar(30) NOT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`id_tamu`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `reservasi` (
  `id_reservasi` int NOT NULL AUTO_INCREMENT,
  `id_tamu` int DEFAULT NULL,
  `id_kamar` int DEFAULT NULL,
  `tanggal_check_in` date DEFAULT NULL,
  `tanggal_check_out` date DEFAULT NULL,
  `status_reservasi` enum('pending','confirmed','check_in','check_out','cancelled') NOT NULL DEFAULT 'pending',
  `total_biaya` decimal(10,0) DEFAULT NULL,
  PRIMARY KEY (`id_reservasi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `pembayaran` (
  `id_pembayaran` int NOT NULL AUTO_INCREMENT,
  `id_reservasi` int DEFAULT NULL,
  `metode` varchar(50) DEFAULT NULL,
  `jumlah_bayar` decimal(10,0) NOT NULL,
  `tanggal_bayar` datetime DEFAULT NULL,
  `status_verifikasi` enum('pending','verified') NOT NULL DEFAULT 'pending',
  PRIMARY KEY (`id_pembayaran`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `user` (
  `id_user` int NOT NULL AUTO_INCREMENT,
  `nama` varchar(50) DEFAULT NULL,
  `email` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('customer','admin') NOT NULL DEFAULT 'customer',
  `create_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_user`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `user` (`id_user`, `nama`, `email`, `password`, `role`, `create_at`) VALUES
(1, 'rezky', 'rezky@gmail.com', '$2b$10$dTiaTHwvAh2Yh3q16HOJbum1x5WdIMVU0yINdixY6vpDspd5FtjGS', 'admin', '2026-11-01 00:00:00'),
(3, 'alvin', 'alvin@gmail.com', '$2b$10$LrsMVGZD7YUs/TwHewxwbO3XEShA1YvjVYflZMMk.8j20QE5D1qNO', 'admin', '2026-11-01 00:00:00'),
(7, 'diaz', 'diaz@gmail.com', '$2b$10$BkYjTrZKsAktzquyJ/fxE.lc4xCK4eT7CCnQAwRSTfyPnxIc.j4K.', 'admin', '2026-11-01 14:39:49'),
(9, 'Manusia hebat', 'clever@gmail.com', '$2b$10$AkTpUSBSIM4LeksqkWXlh.fyUVFNgNnbXBTUYifP5sB6ukIieK.jq', 'customer', '2026-11-03 14:08:29'),
(11, 'agus salim', 'agus@gmail.com', '$2b$10$C/uxS/NluKeWfMwgKSV7Yejp4Chvi36IMJpAsx4pIbo0ThEySrzMy', 'customer', '2026-11-03 14:52:57'),
(12, 'Galang Erlangga', 'galang@gmail.com', '$2b$10$GmDQ65tTdBqiD0TxZ4oUWeqmBYbqr5FaKFslFvG3MEoYQ8teLh5L6', 'customer', '2026-11-03 15:05:34');

SELECT * FROM tipe_kamar;
SELECT * FROM kamar;
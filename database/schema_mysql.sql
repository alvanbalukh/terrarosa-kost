-- ============================================================================
-- SKEMA DATABASE TERRAROSA KOST (MySQL / MariaDB - Aiven & XAMPP)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `terrarosa_kost`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `terrarosa_kost`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `kios_orders`;
DROP TABLE IF EXISTS `kios_items`;
DROP TABLE IF EXISTS `keluhans`;
DROP TABLE IF EXISTS `ratings`;
DROP TABLE IF EXISTS `pembayarans`;
DROP TABLE IF EXISTS `pemesanans`;
DROP TABLE IF EXISTS `kamars`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `settings`;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Pengaturan Kost
CREATE TABLE `settings` (
  `kunci` VARCHAR(100) NOT NULL,
  `nilai` TEXT,
  PRIMARY KEY (`kunci`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Pengguna (Admin & Penghuni)
CREATE TABLE `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nama` VARCHAR(120) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `no_wa` VARCHAR(30) DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('penghuni','admin') NOT NULL DEFAULT 'penghuni',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Katalog Kamar Kost (Foto menggunakan link ImgBB / URL eksternal)
CREATE TABLE `kamars` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kode_kamar` VARCHAR(30) NOT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `lantai` INT NOT NULL DEFAULT 1,
  `ukuran` VARCHAR(50) DEFAULT '3 x 4 m',
  `harga` INT NOT NULL,
  `fasilitas` VARCHAR(255) DEFAULT 'Wi-Fi, Air, KM Dalam',
  `status` ENUM('tersedia','terisi','perbaikan') NOT NULL DEFAULT 'tersedia',
  `gambar_url` TEXT,
  `deskripsi` TEXT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_kamars_kode` (`kode_kamar`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Pemesanan / Sewa Kamar
CREATE TABLE `pemesanans` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kode` VARCHAR(30) NOT NULL,
  `kamar_id` INT NOT NULL,
  `user_id` INT DEFAULT NULL,
  `nama_pemesan` VARCHAR(120) NOT NULL,
  `no_wa` VARCHAR(30) NOT NULL,
  `tanggal_masuk` DATE NOT NULL,
  `durasi_bulan` INT NOT NULL DEFAULT 1,
  `total` INT NOT NULL,
  `dp` INT NOT NULL DEFAULT 0,
  `status` ENUM('menunggu_bayar','aktif','selesai','batal') NOT NULL DEFAULT 'menunggu_bayar',
  `catatan` TEXT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_pemesanans_kode` (`kode`),
  KEY `idx_pemesanans_kamar` (`kamar_id`),
  CONSTRAINT `fk_pemesanans_kamar` FOREIGN KEY (`kamar_id`) REFERENCES `kamars` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Pembayaran (Link bukti transfer ImgBB / upload)
CREATE TABLE `pembayarans` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `pemesanan_id` INT NOT NULL,
  `metode` VARCHAR(60) NOT NULL DEFAULT 'Transfer Bank / QRIS',
  `nominal` INT NOT NULL,
  `bukti_url` TEXT,
  `status` ENUM('menunggu_verifikasi','lunas','ditolak') NOT NULL DEFAULT 'menunggu_verifikasi',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pembayarans_pemesanan` (`pemesanan_id`),
  CONSTRAINT `fk_pembayarans_pemesanan` FOREIGN KEY (`pemesanan_id`) REFERENCES `pemesanans` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Ulasan / Rating Kamar
CREATE TABLE `ratings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kamar_id` INT DEFAULT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `rating` TINYINT NOT NULL DEFAULT 5,
  `komentar` TEXT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Keluhan Penghuni
CREATE TABLE `keluhans` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nama` VARCHAR(120) NOT NULL,
  `no_wa` VARCHAR(30) NOT NULL,
  `kode_kamar` VARCHAR(30) DEFAULT '',
  `kategori` ENUM('air_listrik','wifi','kebersihan','keamanan','lainnya') NOT NULL DEFAULT 'lainnya',
  `isi_keluhan` TEXT NOT NULL,
  `tanggapan_admin` TEXT,
  `status` ENUM('baru','diproses','selesai') NOT NULL DEFAULT 'baru',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Kios / Kantin Kost
CREATE TABLE `kios_items` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nama` VARCHAR(120) NOT NULL,
  `kategori` VARCHAR(60) DEFAULT 'Makanan & Minuman',
  `harga` INT NOT NULL,
  `stok` INT NOT NULL DEFAULT 10,
  `gambar_url` TEXT,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `kios_orders` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nama_pemesan` VARCHAR(120) NOT NULL,
  `kode_kamar` VARCHAR(30) NOT NULL,
  `item_id` INT NOT NULL,
  `qty` INT NOT NULL DEFAULT 1,
  `total` INT NOT NULL,
  `status` ENUM('baru','diantar','selesai') NOT NULL DEFAULT 'baru',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ===================== DATA AWAL =====================
INSERT INTO `settings` (`kunci`, `nilai`) VALUES
 ('nama_kost', 'TerraRosa Kost'),
 ('tagline', 'Kost nyaman, aman, dan strategis dengan fasilitas lengkap.'),
 ('alamat', 'Kupang, Nusa Tenggara Timur'),
 ('wa', '6281352880404'),
 ('maps_url', 'https://maps.app.goo.gl/BkUduEtJ1hRADEUG8?g_st=ac'),
 ('rekening', 'BRI 0000-0000-0000 a.n. TerraRosa Kost');

INSERT INTO `kamars` (`id`, `kode_kamar`, `nama`, `lantai`, `ukuran`, `harga`, `fasilitas`, `status`, `gambar_url`, `deskripsi`) VALUES
(1, 'L1-01', 'Kamar L1-01', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(2, 'L1-02', 'Kamar L1-02', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(3, 'L1-03', 'Kamar L1-03', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(4, 'L1-04', 'Kamar L1-04', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(5, 'L1-05', 'Kamar L1-05', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(6, 'L1-06', 'Kamar L1-06', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(7, 'L1-07', 'Kamar L1-07', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(8, 'L1-08', 'Kamar L1-08', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(9, 'L1-09', 'Kamar L1-09', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(10, 'L1-10', 'Kamar L1-10', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(13, 'L1-11', 'Kamar L1-11', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(14, 'L1-12', 'Kamar L1-12', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(15, 'L1-13', 'Kamar L1-13', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(16, 'L1-14', 'Kamar L1-14', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(17, 'L1-15', 'Kamar L1-15', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(18, 'L1-16', 'Kamar L1-16', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(19, 'L1-17', 'Kamar L1-17', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(20, 'L1-18', 'Kamar L1-18', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(21, 'L1-19', 'Kamar L1-19', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(22, 'L1-20', 'Kamar L1-20', 1, '3 x 4 m', 625000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(23, 'L2-01', 'Kamar L2-01', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(24, 'L2-02', 'Kamar L2-02', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(25, 'L2-03', 'Kamar L2-03', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(26, 'L2-04', 'Kamar L2-04', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(27, 'L2-05', 'Kamar L2-05', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(28, 'L2-06', 'Kamar L2-06', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(29, 'L2-07', 'Kamar L2-07', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(30, 'L2-08', 'Kamar L2-08', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(31, 'L2-09', 'Kamar L2-09', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(32, 'L2-10', 'Kamar L2-10', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(33, 'L2-11', 'Kamar L2-11', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(34, 'L2-12', 'Kamar L2-12', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'terisi', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(35, 'L2-13', 'Kamar L2-13', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(36, 'L2-14', 'Kamar L2-14', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(37, 'L2-15', 'Kamar L2-15', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(38, 'L2-16', 'Kamar L2-16', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(39, 'L2-17', 'Kamar L2-17', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(40, 'L2-18', 'Kamar L2-18', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(41, 'L2-19', 'Kamar L2-19', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.'),
(42, 'L2-20', 'Kamar L2-20', 2, '3 x 4 m', 650000, 'Wi-Fi, air, dapur bersama, parkiran luas, kamar mandi dalam', 'tersedia', '', 'Kamar ukuran 3 × 4 meter. Fasilitas: Wi-Fi, air, dapur bersama, parkiran luas, dan kamar mandi dalam.');

INSERT INTO `kios_items` (`id`, `nama`, `kategori`, `harga`, `stok`, `gambar_url`, `is_active`) VALUES
(1, 'Isi Ulang Air Galon', 'Kios Kost', 5000, 20, '', 1),
(2, 'masako 11g', 'Kios Kost', 500, 20, '', 1);

INSERT INTO `ratings` (`kamar_id`, `nama`, `rating`, `komentar`) VALUES
 (1, 'Rina (Penghuni L1)', 5, 'Kostnya bersih, tenang, dan Wi-Fi lancar untuk kuliah.');

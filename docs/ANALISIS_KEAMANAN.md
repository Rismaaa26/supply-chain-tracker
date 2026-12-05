# Analisis Keamanan: SupplyChainTracker

Versi kontrak: Solidity 0.8.24, 1 kontrak (68 SLOC), tanpa assembly, tanpa panggilan eksternal, tanpa transfer ETH.
Alat: Slither 0.11.6 (102 detektor), Hardhat test (17 kasus). Keluaran mentah Slither ada di `slither-output.txt`.

## 1. Aset dan model ancaman

| Aset | Yang harus dijaga |
|---|---|
| Integritas catatan perjalanan batch | Hanya pihak yang berhak boleh mengubah status |
| Rantai kustodi | Barang hanya berpindah ke pihak berikutnya yang sah dan setuju |
| Peran pengguna | Hanya admin yang menetapkan peran |

Penyerang yang dipertimbangkan: (a) pihak luar tanpa peran, (b) pengguna ber-peran yang melanggar urutan, (c) pemegang yang mengirim ke alamat salah, (d) admin yang lalai atau kuncinya hilang.

## 2. Hasil Slither

| # | Detektor | Tingkat | Lokasi | Penilaian |
|---|---|---|---|---|
| 1 | `timestamp` | Low | `transferCustody` | **False positive** |
| 2 | `timestamp` | Low | `confirmReceipt` | **False positive** |

Alasan: kedua fungsi memakai `block.timestamp` **hanya sebagai argumen `emit`** (penanda waktu pada event). Nilainya tidak pernah dipakai dalam perbandingan atau keputusan akses. Detektor menandai karena fungsi itu memuat `require` dan `block.timestamp` sekaligus. Manipulasi timestamp oleh validator (rentang beberapa detik) tidak memengaruhi logika kontrak. Tidak ada perubahan kode yang diperlukan. Tidak ada temuan high atau medium.

## 3. Pemetaan risiko ke kontrol dan bukti uji

| Risiko | Kontrol di kontrak | Test |
|---|---|---|
| Pihak luar menetapkan peran | `onlyAdmin` pada `assignRole` | #7 |
| Non-produsen membuat batch | `roles[msg.sender] == Producer` | #8 |
| Pihak lain memindahkan batch | `msg.sender == currentHolder` | #9 |
| Transfer ganda saat sedang dikirim | `status != InTransit` | #10 |
| Kirim ke alamat nol atau diri sendiri | validasi `to` | #11 |
| Melompati tahap rantai pasok | `roles[to] == roles[msg.sender] + 1` | #12 |
| Pihak lain mengklaim barang | `msg.sender == pendingHolder` | #13, #15 |
| Akses batch fiktif | modifier `batchExists` | #14 |
| Input kosong atau tidak valid | `require` nama, alamat nol, `Role.None` | #16, #17 |
| Integer overflow | Solidity 0.8+ (pemeriksaan bawaan) | n/a |
| Reentrancy | Tidak ada panggilan eksternal atau transfer ETH, sehingga tidak ada jalur masuk | n/a |
| `tx.origin` phishing | Tidak dipakai; otorisasi memakai `msg.sender` | n/a |

Serah terima dua langkah (kirim lalu konfirmasi) memastikan kepemilikan tidak berpindah ke alamat yang tidak aktif atau tidak setuju.

## 4. Keterbatasan yang diketahui (dari tinjauan manual)

Bagian ini sengaja dituliskan apa adanya. Slither tidak mendeteksinya karena ini soal desain, bukan bug kode.

| # | Keterbatasan | Dampak | Saran perbaikan |
|---|---|---|---|
| K1 | **Tidak ada pembatalan pengiriman.** Jika penerima yang ditunjuk tidak pernah mengonfirmasi, atau pengirim salah memilih alamat (berperan benar tetapi bukan yang dimaksud), batch tetap `InTransit` selamanya dan tidak bisa dipindahkan lagi. | Batch macet (masalah *liveness*), bukan pencurian | Tambah `cancelTransfer(id)` yang hanya bisa dipanggil pemegang saat ini |
| K2 | **Peran tidak bisa dicabut.** `assignRole` menolak `Role.None`, jadi peran yang salah tetapkan hanya bisa ditimpa dengan peran lain. | Akun yang disalahkan peran tidak bisa dinonaktifkan | Tambah `revokeRole` atau izinkan `Role.None` |
| K3 | **Admin tunggal dan tidak dapat diganti** (`immutable`). Kunci admin hilang berarti peran baru tidak bisa ditetapkan lagi. Kunci admin bocor berarti penyerang bisa menetapkan peran sembarangan. | Titik kegagalan tunggal | Multisig atau `Ownable2Step` |
| K4 | **Perubahan peran tidak mengubah kustodi yang berjalan.** `confirmReceipt` tidak memeriksa ulang peran penerima. | Kecil; batch tetap konsisten | Periksa peran saat konfirmasi bila diperlukan |
| K5 | **Panjang string tidak dibatasi** (`name`, `origin`). | Hanya pemanggil yang menanggung gas; tidak mengganggu pengguna lain | Batasi panjang di kontrak (frontend sudah `maxlength`) |
| K6 | **Data publik.** Semua catatan dan alamat terbaca siapa saja. | Privasi | Jangan simpan data sensitif |
| K7 | **Masalah oracle (*garbage in, garbage out*).** Blockchain mencatat klaim peserta, bukan kebenaran fisik barang. | Catatan bisa jujur secara teknis tetapi salah secara fisik | Verifikasi di luar rantai (sensor IoT, audit, foto bertanda tangan) |

K1 adalah yang paling relevan untuk penggunaan nyata dan layak dijadikan pengembangan lanjutan.

## 5. Keamanan frontend

| Risiko | Kontrol | Verifikasi |
|---|---|---|
| XSS dari data on-chain (nama produk berisi HTML) | Semua teks dimasukkan lewat `textContent`, bukan `innerHTML` | Diuji: `Kopi <b>Arabika</b>` tampil sebagai teks |
| Salah jaringan | Peringatan bila `chainId` wallet berbeda dari `config.js` | Manual |
| Alamat kontrak salah | Cek `getCode` sebelum memuat kontrak | Manual |
| Kebocoran kunci | Frontend tidak pernah meminta atau menyimpan private key; penandatanganan oleh MetaMask | Tinjauan kode |
| Kunci di repositori | `.env` ada di `.gitignore`; hanya `.env.example` yang di-commit | `git check-ignore .env` |

## 6. Cara mereproduksi
```bash
pip install slither-analyzer solc-select
solc-select install 0.8.24 && solc-select use 0.8.24
slither contracts/SupplyChainTracker.sol
npx hardhat test
```

## 7. Kesimpulan
Untuk lingkup proyek (jaringan lokal/testnet, aset non-nyata), kontrak tidak memiliki kerentanan high atau medium yang terdeteksi, dan semua kontrol akses terbukti oleh test. Sebelum dipakai di produksi, perlu dibereskan K1 sampai K3 dan dilakukan audit independen.

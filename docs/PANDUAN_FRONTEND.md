# Panduan Frontend dan Demo

## 1. Jalankan blockchain lokal dan deploy
```bash
# Terminal 1
npx hardhat node

# Terminal 2
npm run deploy:local     # deploy + tetapkan peran akun #1..#4 + isi frontend/config.js
npm run serve            # buka http://localhost:5173   (alternatif: cd frontend && python3 -m http.server 5173)
```

## 2. Siapkan MetaMask (hanya jaringan lokal)
1. Tambah jaringan manual: Nama `Hardhat Local`, RPC `http://127.0.0.1:8545`, Chain ID `31337`, simbol `ETH`.
2. Impor akun latihan dari daftar `npx hardhat node`. Kunci ini **publik dan hanya berlaku di jaringan lokal**. Jangan pernah mengimpor private key/seed phrase wallet pribadi.

| Akun | Peran |
|---|---|
| #0 | Admin (deployer) |
| #1 | Produsen |
| #2 | Distributor |
| #3 | Retailer |
| #4 | Konsumen |

Jika Hardhat node di-restart dan MetaMask mengeluh soal nonce: Pengaturan > Lanjutan > **Hapus data aktivitas** (Clear activity tab data).

## 3. Skenario demo (ganti akun di MetaMask tiap langkah; halaman akan memuat ulang)
1. **Produsen (#1)**: isi nama dan asal, klik *Buat batch*.
2. **Produsen**: ID batch = 1, penerima = alamat akun #2, klik *Kirim*.
3. **Distributor (#2)**: ID = 1, klik *Konfirmasi terima*. Lalu kirim ke akun #3.
4. **Retailer (#3)**: konfirmasi, lalu kirim ke akun #4.
5. **Konsumen (#4)**: konfirmasi.
6. Klik baris batch pada daftar untuk melihat **lini masa** dari event on-chain.
7. Demo kegagalan: coba *Buat batch* memakai akun Distributor. Pesan revert "Hanya produsen" akan tampil.

## 4. Catatan teknis
- Data dibaca lewat `getShipment`, `batchCount`, `roles`; transaksi dikirim lewat `assignRole`, `createBatch`, `transferCustody`, `confirmReceipt`.
- Lini masa memakai `queryFilter` untuk tiga event, diurutkan per blok.
- Teks dari chain dimasukkan lewat `textContent` (bukan `innerHTML`) agar nama produk yang berisi HTML tidak dieksekusi (XSS). Ini sudah diuji.
- `ethers.umd.min.js` disertakan lokal supaya tidak bergantung pada CDN.

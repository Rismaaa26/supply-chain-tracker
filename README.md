# Supply Chain Tracker (Blockchain)

Pelacakan perjalanan batch hasil tani UMKM: panen → kirim → terima. Setiap tahap dicatat sebagai transaksi dan event on-chain.

## Fitur kontrak
- `assignRole` (admin), `createBatch` (produsen), `transferCustody` (pemegang saat ini), `confirmReceipt` (penerima ditunjuk), `getShipment` (view)
- Serah terima dua langkah; urutan peran: Produsen → Distributor → Retailer → Konsumen
- Event: `RoleAssigned`, `BatchCreated`, `CustodyTransferred`, `ReceiptConfirmed`

## Menjalankan
```bash
npm install --legacy-peer-deps
npx hardhat compile
npx hardhat test                 # 17 test case
npx hardhat node                 # terminal 1: blockchain lokal
npm run deploy:local             # terminal 2: deploy + set peran (akun bawaan Hardhat)
```
Jika kompilasi gagal mengunduh compiler (jaringan terbatas): `SOLC_LOCAL=1 npx hardhat test` (memakai paket npm `solc`).

## Keselamatan
- Jangan pernah memakai private key/seed phrase pribadi atau aset kripto nyata.
- Gunakan jaringan lokal atau testnet dengan wallet latihan. `.env` sudah ada di `.gitignore`; jangan di-commit.

## Frontend
Aplikasi web statis di `frontend/` (ethers.js + MetaMask): baca data, kirim transaksi, dan lini masa batch.
Lihat `docs/PANDUAN_FRONTEND.md` (menjalankan + demo), `docs/ARSITEKTUR.md`, dan `docs/ANALISIS_KEAMANAN.md`.

# Arsitektur Sistem

## 1. Gambaran umum
```mermaid
flowchart LR
  U[Pengguna<br/>Produsen / Distributor / Retailer / Konsumen / Admin] --> W[MetaMask<br/>menandatangani transaksi]
  W --> F[Frontend<br/>HTML + ethers.js]
  F -- baca: getShipment, batchCount, roles, queryFilter --> N[(Node Hardhat lokal<br/>chainId 31337)]
  F -- tulis: assignRole, createBatch, transferCustody, confirmReceipt --> W
  W --> N
  N --> C[[SupplyChainTracker.sol]]
  C -- event --> N
```

## 2. Model data
```mermaid
classDiagram
  class SupplyChainTracker {
    +address admin
    +uint256 batchCount
    +mapping roles
    -mapping shipments
    +assignRole(user, role)
    +createBatch(name, origin) id
    +transferCustody(id, to)
    +confirmReceipt(id)
    +getShipment(id) Shipment
  }
  class Shipment {
    uint256 id
    string name
    string origin
    address currentHolder
    address pendingHolder
    Status status
    uint64 createdAt
  }
  SupplyChainTracker "1" o-- "*" Shipment
```
Enum `Role`: None, Producer, Distributor, Retailer, Consumer. Enum `Status`: Harvested, InTransit, Received.

## 3. Mesin status batch
```mermaid
stateDiagram-v2
  [*] --> Harvested: createBatch (produsen)
  Harvested --> InTransit: transferCustody (pemegang saat ini)
  InTransit --> Received: confirmReceipt (penerima yang ditunjuk)
  Received --> InTransit: transferCustody (pemegang baru)
  Received --> [*]: pemegang = Konsumen (akhir rantai)
```

## 4. Urutan satu siklus serah terima
```mermaid
sequenceDiagram
  participant P as Produsen
  participant C as Kontrak
  participant D as Distributor
  P->>C: createBatch("Kopi", "Banjarnegara")
  C-->>P: event BatchCreated
  P->>C: transferCustody(1, distributor)
  Note over C: cek pemegang, status, urutan peran
  C-->>P: event CustodyTransferred (InTransit)
  D->>C: confirmReceipt(1)
  Note over C: cek penerima yang ditunjuk
  C-->>D: event ReceiptConfirmed (Received)
```

## 5. Aturan akses
| Fungsi | Siapa yang boleh | Prasyarat utama |
|---|---|---|
| `assignRole` | Admin | alamat bukan nol, role bukan None |
| `createBatch` | Produsen | nama tidak kosong |
| `transferCustody` | Pemegang saat ini | status bukan InTransit; penerima satu tahap setelah pengirim |
| `confirmReceipt` | Penerima yang ditunjuk | status InTransit |
| `getShipment` | Siapa saja (view) | batch ada |

## 6. Event dan lini masa
Tiap tahap memancarkan event berindeks `batchId`. Frontend mengambil tiga jenis event dengan `queryFilter`, menggabungkan, lalu mengurutkan berdasarkan nomor blok dan indeks log. Hasilnya adalah lini masa perjalanan batch tanpa menyimpan riwayat di storage (hemat gas).

## 7. Keputusan desain
- **Serah terima dua langkah**: mencegah barang tercatat pindah ke alamat yang tidak setuju atau tidak aktif.
- **Urutan peran ketat**: mencerminkan rantai pasok nyata dan mencegah lompatan tahap.
- **Riwayat lewat event, bukan array di storage**: lebih murah dan cukup untuk lini masa.
- **Admin `immutable`**: sederhana untuk lingkup tugas; keterbatasannya dibahas di `ANALISIS_KEAMANAN.md` (K3).

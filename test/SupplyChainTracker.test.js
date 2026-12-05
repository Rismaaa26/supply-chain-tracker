const { expect } = require("chai");
const { ethers } = require("hardhat");

// Enum (selaras dengan kontrak)
const Role = { None: 0, Producer: 1, Distributor: 2, Retailer: 3, Consumer: 4 };
const Status = { Harvested: 0, InTransit: 1, Received: 2 };

describe("SupplyChainTracker", function () {
  let c, admin, producer, distributor, retailer, consumer, stranger;

  beforeEach(async function () {
    [admin, producer, distributor, retailer, consumer, stranger] = await ethers.getSigners();
    c = await (await ethers.getContractFactory("SupplyChainTracker")).deploy();
    await c.waitForDeployment();
    await c.assignRole(producer.address, Role.Producer);
    await c.assignRole(distributor.address, Role.Distributor);
    await c.assignRole(retailer.address, Role.Retailer);
    await c.assignRole(consumer.address, Role.Consumer);
  });

  const makeBatch = () => c.connect(producer).createBatch("Kopi Arabika", "Banjarnegara");

  describe("Berhasil (happy path)", function () {
    it("1. admin dapat menetapkan peran", async function () {
      await expect(c.assignRole(stranger.address, Role.Retailer))
        .to.emit(c, "RoleAssigned").withArgs(stranger.address, Role.Retailer);
      expect(await c.roles(stranger.address)).to.equal(Role.Retailer);
    });

    it("2. produsen dapat createBatch dan event BatchCreated terpancar", async function () {
      await expect(makeBatch())
        .to.emit(c, "BatchCreated")
        .withArgs(1, producer.address, "Kopi Arabika", "Banjarnegara", (t) => t > 0);
      expect(await c.batchCount()).to.equal(1);
    });

    it("3. pemegang dapat transferCustody; status menjadi InTransit", async function () {
      await makeBatch();
      await expect(c.connect(producer).transferCustody(1, distributor.address))
        .to.emit(c, "CustodyTransferred")
        .withArgs(1, producer.address, distributor.address, (t) => t > 0);
      const s = await c.getShipment(1);
      expect(s.status).to.equal(Status.InTransit);
      expect(s.pendingHolder).to.equal(distributor.address);
      expect(s.currentHolder).to.equal(producer.address); // belum pindah
    });

    it("4. penerima dapat confirmReceipt; currentHolder berpindah", async function () {
      await makeBatch();
      await c.connect(producer).transferCustody(1, distributor.address);
      await expect(c.connect(distributor).confirmReceipt(1))
        .to.emit(c, "ReceiptConfirmed").withArgs(1, distributor.address, (t) => t > 0);
      const s = await c.getShipment(1);
      expect(s.currentHolder).to.equal(distributor.address);
      expect(s.pendingHolder).to.equal(ethers.ZeroAddress);
      expect(s.status).to.equal(Status.Received);
    });

    it("5. alur penuh produsen -> distributor -> retailer -> konsumen", async function () {
      await makeBatch();
      await c.connect(producer).transferCustody(1, distributor.address);
      await c.connect(distributor).confirmReceipt(1);
      await c.connect(distributor).transferCustody(1, retailer.address);
      await c.connect(retailer).confirmReceipt(1);
      await c.connect(retailer).transferCustody(1, consumer.address);
      await c.connect(consumer).confirmReceipt(1);
      const s = await c.getShipment(1);
      expect(s.currentHolder).to.equal(consumer.address);
      expect(s.status).to.equal(Status.Received);

      // Lini masa dari event: 1 created + 3 transfer + 3 receipt = 7
      const created = await c.queryFilter(c.filters.BatchCreated(1));
      const transfers = await c.queryFilter(c.filters.CustodyTransferred(1));
      const receipts = await c.queryFilter(c.filters.ReceiptConfirmed(1));
      expect(created.length + transfers.length + receipts.length).to.equal(7);
    });

    it("6. getShipment mengembalikan data yang benar", async function () {
      await makeBatch();
      const s = await c.getShipment(1);
      expect(s.id).to.equal(1);
      expect(s.name).to.equal("Kopi Arabika");
      expect(s.origin).to.equal("Banjarnegara");
      expect(s.currentHolder).to.equal(producer.address);
      expect(s.status).to.equal(Status.Harvested);
    });
  });

  describe("Gagal (harus revert)", function () {
    it("7. non-admin memanggil assignRole", async function () {
      await expect(c.connect(stranger).assignRole(stranger.address, Role.Producer))
        .to.be.revertedWith("Bukan admin");
    });

    it("8. non-produsen memanggil createBatch", async function () {
      await expect(c.connect(distributor).createBatch("X", "Y"))
        .to.be.revertedWith("Hanya produsen");
    });

    it("9. bukan pemegang saat ini memanggil transferCustody", async function () {
      await makeBatch();
      await expect(c.connect(stranger).transferCustody(1, distributor.address))
        .to.be.revertedWith("Bukan pemegang saat ini");
    });

    it("10. transfer saat status masih InTransit", async function () {
      await makeBatch();
      await c.connect(producer).transferCustody(1, distributor.address);
      await expect(c.connect(producer).transferCustody(1, distributor.address))
        .to.be.revertedWith("Masih dalam pengiriman");
    });

    it("11. transfer ke alamat nol atau ke diri sendiri", async function () {
      await makeBatch();
      await expect(c.connect(producer).transferCustody(1, ethers.ZeroAddress))
        .to.be.revertedWith("Penerima tidak valid");
      await expect(c.connect(producer).transferCustody(1, producer.address))
        .to.be.revertedWith("Penerima tidak valid");
    });

    it("12. transfer melompati tahap (produsen langsung ke retailer)", async function () {
      await makeBatch();
      await expect(c.connect(producer).transferCustody(1, retailer.address))
        .to.be.revertedWith("Urutan peran salah");
    });

    it("13. confirmReceipt oleh alamat yang bukan penerima ditunjuk", async function () {
      await makeBatch();
      await c.connect(producer).transferCustody(1, distributor.address);
      await expect(c.connect(stranger).confirmReceipt(1))
        .to.be.revertedWith("Bukan penerima yang ditunjuk");
      await expect(c.connect(retailer).confirmReceipt(1))
        .to.be.revertedWith("Bukan penerima yang ditunjuk");
    });

    it("14. mengakses batchId yang tidak ada", async function () {
      await expect(c.getShipment(0)).to.be.revertedWith("Batch tidak ada");
      await expect(c.getShipment(99)).to.be.revertedWith("Batch tidak ada");
      await expect(c.connect(producer).transferCustody(99, distributor.address))
        .to.be.revertedWith("Batch tidak ada");
    });
  });

  describe("Tambahan", function () {
    it("15. confirmReceipt tanpa pengiriman ditolak", async function () {
      await makeBatch();
      await expect(c.connect(distributor).confirmReceipt(1))
        .to.be.revertedWith("Tidak sedang dikirim");
    });

    it("16. createBatch dengan nama kosong ditolak", async function () {
      await expect(c.connect(producer).createBatch("", "Banjarnegara"))
        .to.be.revertedWith("Nama kosong");
    });

    it("17. assignRole dengan alamat nol / Role.None ditolak", async function () {
      await expect(c.assignRole(ethers.ZeroAddress, Role.Producer)).to.be.revertedWith("Alamat nol");
      await expect(c.assignRole(stranger.address, Role.None)).to.be.revertedWith("Role tidak valid");
    });
  });
});

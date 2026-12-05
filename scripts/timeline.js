// Demo: jalankan alur penuh lalu tampilkan lini masa batch dari event on-chain.
const hre = require("hardhat");

async function main() {
  const { ethers } = hre;
  const [admin, producer, distributor, retailer, consumer] = await ethers.getSigners();
  const c = await (await ethers.getContractFactory("SupplyChainTracker")).deploy();
  await c.waitForDeployment();

  const names = {
    [producer.address]: "Produsen",
    [distributor.address]: "Distributor",
    [retailer.address]: "Retailer",
    [consumer.address]: "Konsumen",
  };
  const label = (a) => `${names[a] || "?"} (${a.slice(0, 8)}...)`;

  await (await c.assignRole(producer.address, 1)).wait();
  await (await c.assignRole(distributor.address, 2)).wait();
  await (await c.assignRole(retailer.address, 3)).wait();
  await (await c.assignRole(consumer.address, 4)).wait();

  await (await c.connect(producer).createBatch("Kopi Arabika 50kg", "Banjarnegara")).wait();
  await (await c.connect(producer).transferCustody(1, distributor.address)).wait();
  await (await c.connect(distributor).confirmReceipt(1)).wait();
  await (await c.connect(distributor).transferCustody(1, retailer.address)).wait();
  await (await c.connect(retailer).confirmReceipt(1)).wait();
  await (await c.connect(retailer).transferCustody(1, consumer.address)).wait();
  await (await c.connect(consumer).confirmReceipt(1)).wait();

  // Kumpulkan event untuk batch #1, urutkan berdasarkan blok lalu logIndex
  const batchId = 1;
  const events = [
    ...(await c.queryFilter(c.filters.BatchCreated(batchId))),
    ...(await c.queryFilter(c.filters.CustodyTransferred(batchId))),
    ...(await c.queryFilter(c.filters.ReceiptConfirmed(batchId))),
  ].sort((a, b) => a.blockNumber - b.blockNumber || a.index - b.index);

  console.log(`\n=== LINI MASA BATCH #${batchId} ===`);
  events.forEach((e, i) => {
    let text;
    if (e.eventName === "BatchCreated")
      text = `Dipanen oleh ${label(e.args.producer)} - "${e.args.name}" dari ${e.args.origin}`;
    else if (e.eventName === "CustodyTransferred")
      text = `Dikirim: ${label(e.args.from)} -> ${label(e.args.to)}`;
    else text = `Diterima & dikonfirmasi oleh ${label(e.args.receiver)}`;
    console.log(`${i + 1}. [blok ${e.blockNumber}] ${e.eventName}: ${text}`);
  });
}

main().catch((e) => { console.error(e); process.exitCode = 1; });

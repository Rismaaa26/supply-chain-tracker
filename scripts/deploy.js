const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [admin, producer, distributor, retailer, consumer] = await hre.ethers.getSigners();
  const c = await (await hre.ethers.getContractFactory("SupplyChainTracker")).deploy();
  await c.waitForDeployment();
  const address = await c.getAddress();
  console.log("SupplyChainTracker di-deploy ke:", address);
  console.log("Jaringan:", hre.network.name);

  // Pada jaringan lokal, tetapkan peran otomatis memakai akun bawaan Hardhat (bukan wallet pribadi).
  if (hre.network.name === "localhost" || hre.network.name === "hardhat") {
    await (await c.assignRole(producer.address, 1)).wait();
    await (await c.assignRole(distributor.address, 2)).wait();
    await (await c.assignRole(retailer.address, 3)).wait();
    await (await c.assignRole(consumer.address, 4)).wait();
    console.log("Peran contoh ditetapkan (akun #1..#4).");
  }

  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  const out = { network: hre.network.name, address, deployedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, `${hre.network.name}.json`), JSON.stringify(out, null, 2));

  // Untuk jaringan lokal, tulis alamat kontrak agar frontend langsung terisi.
  if (hre.network.name === "localhost") {
    const cfg = `window.APP_CONFIG = { contractAddress: "${address}", chainId: 31337 };\n`;
    fs.writeFileSync(path.join(__dirname, "..", "frontend", "config.js"), cfg);
    console.log("frontend/config.js diperbarui.");
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });

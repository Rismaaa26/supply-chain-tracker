require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

// Jaringan lokal (default) tidak butuh konfigurasi apa pun.
// Testnet bersifat opsional: isi .env (JANGAN di-commit) dengan wallet LATIHAN saja.
const { SEPOLIA_RPC_URL, PRACTICE_PRIVATE_KEY } = process.env;

const networks = {};
if (SEPOLIA_RPC_URL && PRACTICE_PRIVATE_KEY) {
  networks.sepolia = { url: SEPOLIA_RPC_URL, accounts: [PRACTICE_PRIVATE_KEY] };
}

// --- Hanya aktif bila SOLC_LOCAL=1 (mis. lingkungan tanpa akses internet ke binaries.soliditylang.org) ---
if (process.env.SOLC_LOCAL === "1") {
  const { subtask } = require("hardhat/config");
  const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } = require("hardhat/builtin-tasks/task-names");
  subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, async (args, hre, runSuper) => {
    if (args.solcVersion === "0.8.24") {
      const compilerPath = require.resolve("solc/soljson.js");
      return { compilerPath, isSolcJs: true, version: "0.8.24", longVersion: "0.8.24+commit.e11b9ed9" };
    }
    return runSuper();
  });
}

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks,
};

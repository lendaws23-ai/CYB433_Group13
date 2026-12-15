const hre = require("hardhat");

async function main() {
  const c = await hre.ethers.getContractAt("contracts/ProductAuthenticity_Optimized.sol:ProductAuthenticity",
    "0x13FacdD5d9fCBAedd07FA5cF2077588f9a5e1a51");
  const brand = hre.ethers.Wallet.createRandom().address;
  const shop = hre.ethers.Wallet.createRandom().address;

  for (const [name, addr] of [["addManufacturer", brand],
      ["addRetailer", shop], ["removeRetailer", shop]]) {
    const tx = await c[name](addr);
    await tx.wait();
    console.log(name, "OK, tx hash:", tx.hash);
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });

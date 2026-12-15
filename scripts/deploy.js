const hre = require("hardhat");

async function main() {
  const contractName =
    "contracts/ProductAuthenticity_Optimized.sol:ProductAuthenticity";

  const Contract = await hre.ethers.getContractFactory(contractName);

  console.log("Deploying optimized contract...");

  const contract = await Contract.deploy();

  await contract.waitForDeployment();

  const address = await contract.getAddress();

  console.log("Optimized contract deployed successfully!");
  console.log("Contract Address:", address);
  console.log("Network:", hre.network.name);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
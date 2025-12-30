const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const contractAddress = process.env.CONTRACT_ADDRESS;
  if (!contractAddress) {
    throw new Error("Set CONTRACT_ADDRESS in .env to the deployed contract address");
  }

  const metadataBase = process.env.METADATA_BASE || "ipfs://<CID>/metadata/";
  const to = process.env.TO_ADDRESS || (await hre.ethers.getSigners())[0].address;

  const Panglima = await hre.ethers.getContractFactory("PanglimaMayuNFT");
  const panglima = Panglima.attach(contractAddress);

  for (let i = 1; i <= 5; i++) {
    const uri = `${metadataBase}${i}.json`;
    console.log(`Minting token ${i} -> ${to}  URI: ${uri}`);
    const tx = await panglima.safeMint(to, uri);
    await tx.wait();
  }

  console.log("Minting complete.");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

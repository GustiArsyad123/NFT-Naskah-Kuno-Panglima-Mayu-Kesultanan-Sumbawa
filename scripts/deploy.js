const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const name = process.env.COLLECTION_NAME || "Panglima Mayu Manuscripts";
  const symbol = process.env.TOKEN_SYMBOL || "PMM";
  const royaltyReceiver = process.env.ROYALTY_RECEIVER || (await hre.ethers.getSigners())[0].address;
  // royalty fee numerator is in basis points (10000 = 100%). 500 = 5%.
  const royaltyFee = process.env.ROYALTY_BPS ? parseInt(process.env.ROYALTY_BPS) : 500;

  const Panglima = await hre.ethers.getContractFactory("PanglimaMayuNFT");
  const panglima = await Panglima.deploy(name, symbol, royaltyReceiver, royaltyFee);
  await panglima.deployed();

  console.log("Contract deployed to:", panglima.address);
  console.log("Run 'npm run mint:mumbai' with CONTRACT_ADDRESS set in .env to mint placeholders");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

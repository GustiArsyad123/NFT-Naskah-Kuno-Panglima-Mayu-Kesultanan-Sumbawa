const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("PanglimaMayuNFT", function () {
  let Panglima, panglima, owner, addr1;

  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    Panglima = await ethers.getContractFactory("PanglimaMayuNFT");
    panglima = await Panglima.deploy("Panglima Mayu", "PMM", owner.address, 500);
    await panglima.deployed();
  });

  it("deployer has MINTER_ROLE", async function () {
    const MINTER_ROLE = await panglima.MINTER_ROLE();
    expect(await panglima.hasRole(MINTER_ROLE, owner.address)).to.be.true;
  });

  it("minter can mint and token exists", async function () {
    const tx = await panglima.safeMint(owner.address, "ipfs://cid/1.json");
    await tx.wait();
    expect(await panglima.ownerOf(1)).to.equal(owner.address);
  });

  it("cannot mint when paused", async function () {
    await panglima.pause();
    await expect(panglima.safeMint(owner.address, "ipfs://cid/2.json")).to.be.revertedWith("Pausable: paused");
  });

  it("transfer blocked when paused", async function () {
    await panglima.safeMint(owner.address, "ipfs://cid/3.json");
    await panglima.pause();
    await expect(panglima.transferFrom(owner.address, addr1.address, 1)).to.be.revertedWith("Token transfer while paused");
  });

  it("royalty validation rejects >10000", async function () {
    await expect(panglima.setDefaultRoyalty(owner.address, 10001)).to.be.revertedWith("Royalty fee too high");
  });

  it("royalty setter works for valid value", async function () {
    await panglima.setDefaultRoyalty(owner.address, 250);
    // ERC2981 interface should be supported
    const supports = await panglima.supportsInterface("0x2a55205a"); // ERC2981 interface id
    expect(supports).to.be.true;
  });
});

import { expect } from "chai";
import { ethers } from "hardhat";
import { GoldPulse } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("GoldPulse", function () {
  const TOTAL_SUPPLY = ethers.parseEther("1000000"); // 1M tokens
  const REWARD_POOL = ethers.parseEther("200000"); // 200K tokens (20%)
  const OWNER_SHARE = TOTAL_SUPPLY - REWARD_POOL; // 800K tokens

  let token: GoldPulse;
  let owner: HardhatEthersSigner;
  let addr1: HardhatEthersSigner;
  let addr2: HardhatEthersSigner;
  let addr3: HardhatEthersSigner;

  beforeEach(async function () {
    [owner, addr1, addr2, addr3] = await ethers.getSigners();
    const GoldPulseFactory = await ethers.getContractFactory("GoldPulse");
    token = await GoldPulseFactory.deploy(TOTAL_SUPPLY, REWARD_POOL, owner.address);
    await token.waitForDeployment();
  });

  // ───────────────────────────── Deployment ─────────────────────────────

  describe("Deployment", function () {
    it("should set token name to GoldPulse", async function () {
      expect(await token.name()).to.equal("GoldPulse");
    });

    it("should set token symbol to GP", async function () {
      expect(await token.symbol()).to.equal("GP");
    });

    it("should mint correct total supply", async function () {
      expect(await token.totalSupply()).to.equal(TOTAL_SUPPLY);
    });

    it("should assign owner share to deployer", async function () {
      expect(await token.balanceOf(owner.address)).to.equal(OWNER_SHARE);
    });

    it("should assign reward pool to the contract", async function () {
      const contractAddress = await token.getAddress();
      expect(await token.balanceOf(contractAddress)).to.equal(REWARD_POOL);
    });

    it("should set initialRewardPool correctly", async function () {
      expect(await token.initialRewardPool()).to.equal(REWARD_POOL);
    });

    it("should set rewardPoolRemaining correctly", async function () {
      expect(await token.rewardPoolRemaining()).to.equal(REWARD_POOL);
    });

    it("should set the correct owner", async function () {
      expect(await token.owner()).to.equal(owner.address);
    });

    it("should revert if reward pool is zero", async function () {
      const Factory = await ethers.getContractFactory("GoldPulse");
      await expect(
        Factory.deploy(TOTAL_SUPPLY, 0, owner.address)
      ).to.be.revertedWithCustomError(Factory, "InvalidRewardPoolAmount");
    });

    it("should revert if reward pool exceeds total supply", async function () {
      const Factory = await ethers.getContractFactory("GoldPulse");
      await expect(
        Factory.deploy(TOTAL_SUPPLY, TOTAL_SUPPLY + 1n, owner.address)
      ).to.be.revertedWithCustomError(Factory, "InvalidRewardPoolAmount");
    });
  });

  // ───────────────────── Reward Distribution (Success) ──────────────────

  describe("Reward Distribution - Success", function () {
    it("should distribute to a single recipient", async function () {
      const amount = ethers.parseEther("1000");
      await token.distributeRewards([addr1.address], [amount]);

      expect(await token.balanceOf(addr1.address)).to.equal(amount);
      expect(await token.rewardPoolRemaining()).to.equal(REWARD_POOL - amount);
    });

    it("should distribute to multiple recipients in one batch", async function () {
      const amount1 = ethers.parseEther("500");
      const amount2 = ethers.parseEther("300");
      const amount3 = ethers.parseEther("200");
      const total = amount1 + amount2 + amount3;

      await token.distributeRewards(
        [addr1.address, addr2.address, addr3.address],
        [amount1, amount2, amount3]
      );

      expect(await token.balanceOf(addr1.address)).to.equal(amount1);
      expect(await token.balanceOf(addr2.address)).to.equal(amount2);
      expect(await token.balanceOf(addr3.address)).to.equal(amount3);
      expect(await token.rewardPoolRemaining()).to.equal(REWARD_POOL - total);
    });

    it("should drain pool over multiple distributions", async function () {
      const half = REWARD_POOL / 2n;

      await token.distributeRewards([addr1.address], [half]);
      expect(await token.rewardPoolRemaining()).to.equal(half);

      await token.distributeRewards([addr2.address], [half]);
      expect(await token.rewardPoolRemaining()).to.equal(0n);
    });

    it("should distribute entire pool in one batch", async function () {
      await token.distributeRewards([addr1.address], [REWARD_POOL]);

      expect(await token.balanceOf(addr1.address)).to.equal(REWARD_POOL);
      expect(await token.rewardPoolRemaining()).to.equal(0n);
    });

    it("should emit RewardsDistributed event", async function () {
      const amount = ethers.parseEther("5000");

      await expect(token.distributeRewards([addr1.address, addr2.address], [amount, amount]))
        .to.emit(token, "RewardsDistributed")
        .withArgs(amount * 2n, 2);
    });

    it("should update contract token balance after distribution", async function () {
      const amount = ethers.parseEther("1000");
      const contractAddress = await token.getAddress();

      await token.distributeRewards([addr1.address], [amount]);

      expect(await token.balanceOf(contractAddress)).to.equal(REWARD_POOL - amount);
    });
  });

  // ───────────────────── Reward Distribution (Failure) ──────────────────

  describe("Reward Distribution - Failure", function () {
    it("should revert when pool has insufficient balance", async function () {
      const tooMuch = REWARD_POOL + 1n;

      await expect(
        token.distributeRewards([addr1.address], [tooMuch])
      ).to.be.revertedWithCustomError(token, "InsufficientRewardPool")
        .withArgs(tooMuch, REWARD_POOL);
    });

    it("should revert when arrays have mismatched lengths", async function () {
      await expect(
        token.distributeRewards(
          [addr1.address, addr2.address],
          [ethers.parseEther("100")]
        )
      ).to.be.revertedWithCustomError(token, "ArrayLengthMismatch");
    });

    it("should revert when arrays are empty", async function () {
      await expect(
        token.distributeRewards([], [])
      ).to.be.revertedWithCustomError(token, "EmptyArrays");
    });

    it("should revert when a recipient is the zero address", async function () {
      await expect(
        token.distributeRewards(
          [addr1.address, ethers.ZeroAddress],
          [ethers.parseEther("100"), ethers.parseEther("100")]
        )
      ).to.be.revertedWithCustomError(token, "ZeroAddressRecipient")
        .withArgs(1);
    });

    it("should revert when a recipient is the contract itself", async function () {
      const contractAddress = await token.getAddress();
      await expect(
        token.distributeRewards(
          [addr1.address, contractAddress],
          [ethers.parseEther("100"), ethers.parseEther("100")]
        )
      ).to.be.revertedWithCustomError(token, "SelfDistribution")
        .withArgs(1);
    });

    it("should revert when batch exceeds MAX_BATCH_SIZE", async function () {
      const size = 201;
      const recipients = Array(size).fill(addr1.address);
      const amounts = Array(size).fill(ethers.parseEther("1"));

      await expect(
        token.distributeRewards(recipients, amounts)
      ).to.be.revertedWithCustomError(token, "BatchTooLarge")
        .withArgs(size, 200);
    });

    it("should revert when distributing after pool is fully drained", async function () {
      await token.distributeRewards([addr1.address], [REWARD_POOL]);

      await expect(
        token.distributeRewards([addr2.address], [1n])
      ).to.be.revertedWithCustomError(token, "InsufficientRewardPool")
        .withArgs(1n, 0n);
    });
  });

  // ──────────────────────────── Access Control ──────────────────────────

  describe("Access Control", function () {
    it("should revert when non-owner calls distributeRewards", async function () {
      await expect(
        token.connect(addr1).distributeRewards(
          [addr2.address],
          [ethers.parseEther("100")]
        )
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
        .withArgs(addr1.address);
    });

    it("should allow ownership transfer", async function () {
      await token.transferOwnership(addr1.address);
      expect(await token.owner()).to.equal(addr1.address);
    });

    it("should allow new owner to distribute rewards after transfer", async function () {
      await token.transferOwnership(addr1.address);
      const amount = ethers.parseEther("100");

      await token.connect(addr1).distributeRewards([addr2.address], [amount]);
      expect(await token.balanceOf(addr2.address)).to.equal(amount);
    });

    it("should prevent old owner from distributing after transfer", async function () {
      await token.transferOwnership(addr1.address);

      await expect(
        token.distributeRewards([addr2.address], [ethers.parseEther("100")])
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
        .withArgs(owner.address);
    });

    it("should revert on renounceOwnership", async function () {
      await expect(
        token.renounceOwnership()
      ).to.be.revertedWith("GoldPulse: cannot renounce ownership");
    });
  });
});

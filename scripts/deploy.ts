import { ethers } from "hardhat";

async function main() {
    const totalSupply = ethers.parseEther("1000000"); // 1,000,000 GP
    const rewardPool = ethers.parseEther("200000"); // 200,000 GP (20%)

    const [deployer] = await ethers.getSigners();
    console.log("Deploying GoldPulse with account:", deployer.address);

    const GoldPulse = await ethers.getContractFactory("GoldPulse");
    const token = await GoldPulse.deploy(totalSupply, rewardPool, deployer.address);
    await token.waitForDeployment();

    const address = await token.getAddress();
    console.log("GoldPulse deployed to:", address);
    console.log("Total supply:", ethers.formatEther(totalSupply), "GP");
    console.log("Reward pool:", ethers.formatEther(rewardPool), "GP");
    console.log("Owner balance:", ethers.formatEther(totalSupply - rewardPool), "GP");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

# GoldPulse (GP)

An Ethereum-based ERC-20 token with a built-in reward pool mechanism, designed to support future gold-price-based reward distribution.

## Overview

- **Token Name:** GoldPulse
- **Symbol:** GP
- **Standard:** ERC-20
- **Supply:** Fixed at deployment (default: 1,000,000 GP)
- **Reward Pool:** 20% of supply held by the contract for owner-distributed rewards
- **Network:** Ethereum (Sepolia testnet for development)

## Architecture

```
GoldPulse.sol
├── ERC20 (OpenZeppelin) — standard token functionality
└── Ownable (OpenZeppelin) — owner-only reward distribution
```

**Key design decisions:**
- Explicit `_rewardPoolRemaining` tracking variable (not reliant on `balanceOf(address(this))`) prevents accounting errors from accidental external transfers
- Checks-Effects-Interactions (CEI) pattern in `distributeRewards`
- Custom errors for gas-efficient reverts
- No `receive()`/`fallback()` — prevents accidental ETH deposits

## Setup

### Prerequisites

- Node.js >= 18
- npm

### Install

```bash
npm install
```

### Environment Configuration

Copy the example environment file and fill in your values:

```bash
cp .env.example .env
```

Required variables:

| Variable | Description |
|---|---|
| `SEPOLIA_RPC_URL` | Sepolia RPC endpoint (Alchemy, Infura, etc.) |
| `DEPLOYER_PRIVATE_KEY` | Deployer wallet private key (without 0x prefix) |
| `ETHERSCAN_API_KEY` | (Optional) For contract verification |

## Compile

```bash
npx hardhat compile
```

## Test

```bash
npx hardhat test
```

## Deploy to Sepolia

```bash
npx hardhat run scripts/deploy.ts --network sepolia
```

Output:
```
Deploying GoldPulse with account: 0x...
GoldPulse deployed to: 0x...
Total supply: 1000000.0 GP
Reward pool: 200000.0 GP
Owner balance: 800000.0 GP
```

## Usage

### Distribute Rewards

Only the contract owner can distribute rewards from the pool. Use batch distribution to send to multiple addresses in one transaction:

```javascript
// Connect to deployed contract
const token = await ethers.getContractAt("GoldPulse", "DEPLOYED_ADDRESS");

// Distribute to multiple recipients
await token.distributeRewards(
  ["0xRecipient1...", "0xRecipient2...", "0xRecipient3..."],
  [
    ethers.parseEther("100"),  // 100 GP to recipient 1
    ethers.parseEther("50"),   // 50 GP to recipient 2
    ethers.parseEther("75"),   // 75 GP to recipient 3
  ]
);

// Check remaining pool
const remaining = await token.rewardPoolRemaining();
console.log("Remaining pool:", ethers.formatEther(remaining), "GP");
```

### Read-Only Queries

```javascript
await token.name();               // "GoldPulse"
await token.symbol();             // "GP"
await token.totalSupply();        // 1000000e18
await token.initialRewardPool();  // 200000e18
await token.rewardPoolRemaining();// Current remaining pool
await token.balanceOf(address);   // Token balance of any address
```

## Contract API

| Function | Access | Description |
|---|---|---|
| `distributeRewards(address[], uint256[])` | Owner only | Batch distribute rewards from pool |
| `rewardPoolRemaining()` | Public | View remaining reward pool |
| `initialRewardPool()` | Public | View original reward pool allocation |
| Standard ERC-20 functions | Public | `transfer`, `approve`, `transferFrom`, etc. |

## Security

- Fixed supply — no minting after deployment
- Owner-only reward distribution via OpenZeppelin `Ownable`
- Explicit reward pool tracking prevents balance manipulation
- Custom errors with descriptive revert reasons
- No proxy/upgrade pattern — immutable contract logic
- No hidden permissions or backdoors

## Future Extensibility

The architecture supports adding:
- Gold price oracle integration (`setOracle()` + automated triggers)
- Off-chain automation services calling `distributeRewards`
- Frontend dashboard reading `rewardPoolRemaining()` and events
- Governance layer replacing `Ownable` with `AccessControl` or Timelock

## License

MIT

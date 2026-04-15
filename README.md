# GoldPulse Token (GP)

[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-blue)](https://soliditylang.org/)
[![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-v5-blueviolet)](https://www.openzeppelin.com/contracts)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

An Ethereum ERC-20 token with a built-in **reward pool mechanism**, designed to support gold-price-based reward distribution.

---

## Overview

GoldPulse is a fixed-supply ERC-20 token where a portion of the total supply is allocated to a **reward pool** held by the smart contract. The contract owner can distribute rewards from this pool to multiple recipients in a single transaction.

| Property | Value |
|---|---|
| **Token Name** | GoldPulse |
| **Symbol** | GP |
| **Standard** | ERC-20 |
| **Decimals** | 18 |
| **Total Supply** | 1,000,000 GP (configurable at deploy) |
| **Reward Pool** | 200,000 GP (20%, configurable at deploy) |
| **Network** | Ethereum (Sepolia testnet for dev) |

---

## Architecture

```
GoldPulse.sol
├── ERC20 (OpenZeppelin v5) — Standard token functionality
└── Ownable (OpenZeppelin v5) — Owner-only reward distribution
```

### Key Design Decisions

- **Explicit reward pool tracking** — Uses a dedicated `_rewardPoolRemaining` variable instead of `balanceOf(address(this))`. This prevents accounting errors if tokens are accidentally sent to the contract from external addresses.
- **Checks-Effects-Interactions (CEI)** — State is updated before any token transfers to prevent reentrancy.
- **Custom errors** — Gas-efficient reverts with descriptive error types.
- **Batch distribution** — Distribute rewards to up to 200 recipients in one transaction.
- **renounceOwnership disabled** — Prevents accidental permanent locking of the reward pool.
- **Self-distribution blocked** — Cannot distribute rewards to the contract itself (would silently lock tokens).
- **No receive/fallback** — Contract cannot accept ETH, preventing accidental deposits.

---

## Security

| Feature | Detail |
|---|---|
| Fixed supply | No minting after deployment |
| Immutable logic | No proxy/upgradeability pattern |
| Owner-only distribution | OpenZeppelin `Ownable` access control |
| Batch size capped | Max 200 recipients per call |
| No hidden permissions | No backdoors, no admin mint, no pause |
| Overflow protection | Solidity 0.8.24 built-in checks |
| Audited patterns | OpenZeppelin battle-tested base contracts |

---

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- npm

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/goldpulse-token.git
cd goldpulse-token
npm install
```

### 2. Compile

```bash
npx hardhat compile
```

### 3. Run Tests

```bash
npx hardhat test
```

---

## Deploy to Sepolia Testnet

### 1. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
DEPLOYER_PRIVATE_KEY=your_private_key_without_0x
ETHERSCAN_API_KEY=your_etherscan_key          # optional
```

> **Where to get these:**
> - **RPC URL** — Free account at [Alchemy](https://www.alchemy.com/) or [Infura](https://www.infura.io/)
> - **Private key** — Export from MetaMask (Account Details → Export Private Key)
> - **Sepolia ETH** — Free from [Google Cloud Faucet](https://cloud.google.com/application/web3/faucet/ethereum/sepolia) or [Alchemy Faucet](https://www.alchemy.com/faucets/ethereum-sepolia)
> - **Etherscan API** — Free at [etherscan.io/apis](https://etherscan.io/apis)

### 2. Deploy

```bash
npx hardhat run scripts/deploy.ts --network sepolia
```

Output:

```
Deploying GoldPulse with account: 0x...
GoldPulse deployed to: 0xCONTRACT_ADDRESS
Total supply: 1000000.0 GP
Reward pool: 200000.0 GP
Owner balance: 800000.0 GP
```

### 3. Verify on Etherscan (Optional)

```bash
npx hardhat verify --network sepolia CONTRACT_ADDRESS \
  "1000000000000000000000000" \
  "200000000000000000000000" \
  "YOUR_DEPLOYER_ADDRESS"
```

---

## Usage

### Distribute Rewards

Only the contract owner can call this. Supports batch distribution to up to 200 addresses per transaction.

```javascript
const token = await ethers.getContractAt("GoldPulse", "CONTRACT_ADDRESS");

// Distribute to 3 recipients in one transaction
await token.distributeRewards(
  [
    "0xRecipient1...",
    "0xRecipient2...",
    "0xRecipient3...",
  ],
  [
    ethers.parseEther("100"),   // 100 GP
    ethers.parseEther("50"),    //  50 GP
    ethers.parseEther("75"),    //  75 GP
  ]
);
```

### Read Contract State

```javascript
await token.name();                // "GoldPulse"
await token.symbol();              // "GP"
await token.totalSupply();         // 1000000e18
await token.initialRewardPool();   // 200000e18  (never changes)
await token.rewardPoolRemaining(); // Current remaining pool
await token.balanceOf(address);    // Any address's GP balance
await token.owner();               // Current owner address
```

### Transfer Ownership

```javascript
await token.transferOwnership("0xNewOwner...");
```

---

## Contract API

| Function | Access | Description |
|---|---|---|
| `distributeRewards(address[], uint256[])` | Owner | Batch distribute from reward pool (max 200 recipients) |
| `rewardPoolRemaining()` | Public | View remaining distributable tokens |
| `initialRewardPool()` | Public | View original reward pool allocation |
| `transferOwnership(address)` | Owner | Transfer contract ownership |
| `owner()` | Public | View current owner |
| `MAX_BATCH_SIZE()` | Public | Returns 200 |
| Standard ERC-20 | Public | `transfer`, `approve`, `transferFrom`, `balanceOf`, `allowance` |

---

## Project Structure

```
├── contracts/
│   └── GoldPulse.sol         # Token contract
├── test/
│   └── GoldPulse.test.ts     # 28 tests
├── scripts/
│   └── deploy.ts             # Deployment script
├── hardhat.config.ts         # Hardhat configuration
├── .env.example              # Environment template
└── README.md
```

---

## Test Coverage

```
  GoldPulse
    Deployment
      ✔ Token name, symbol, total supply
      ✔ Owner balance = supply - pool
      ✔ Contract balance = pool
      ✔ Reverts on invalid constructor args
    Reward Distribution — Success
      ✔ Single and batch distribution
      ✔ Pool drains correctly over multiple calls
      ✔ Event emission with correct args
    Reward Distribution — Failure
      ✔ Insufficient pool balance
      ✔ Mismatched / empty arrays
      ✔ Zero address recipient
      ✔ Self-distribution blocked
      ✔ Batch size exceeds 200
    Access Control
      ✔ Non-owner rejected
      ✔ Ownership transfer works
      ✔ renounceOwnership disabled

  28 passing
```

---

## Future Roadmap

The architecture is designed to support:

- **Gold price oracle** — Integrate Chainlink or custom oracle to automate reward calculations
- **Automated distribution** — Off-chain service triggers `distributeRewards` based on oracle data
- **Frontend dashboard** — Read `rewardPoolRemaining()`, `initialRewardPool`, and `RewardsDistributed` events
- **Governance** — Upgrade to `AccessControl`, multi-sig, or timelock for mainnet

---

## License

[MIT](LICENSE)

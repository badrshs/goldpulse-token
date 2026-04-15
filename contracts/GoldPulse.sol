// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GoldPulse (GP)
 * @notice ERC-20 token with a built-in reward pool for future gold-price-based distributions.
 * @dev Fixed supply minted at deployment. A portion is held by the contract as a reward pool.
 *      Only the owner can distribute rewards from the pool.
 */
contract GoldPulse is ERC20, Ownable {
    /// @notice The reward pool size set at deployment (immutable, for transparency).
    uint256 public immutable initialRewardPool;

    /// @notice Remaining tokens available for reward distribution.
    uint256 private _rewardPoolRemaining;

    /// @notice Emitted when rewards are distributed from the pool.
    event RewardsDistributed(uint256 totalAmount, uint256 recipientCount);

    uint256 public constant MAX_BATCH_SIZE = 200;

    error EmptyArrays();
    error ArrayLengthMismatch();
    error BatchTooLarge(uint256 size, uint256 max);
    error ZeroAddressRecipient(uint256 index);
    error SelfDistribution(uint256 index);
    error InsufficientRewardPool(uint256 requested, uint256 available);
    error InvalidRewardPoolAmount();

    /**
     * @param totalSupply_ Total token supply (in wei, i.e. with 18 decimals).
     * @param rewardPoolAmount_ Tokens allocated to the reward pool (in wei).
     * @param initialOwner Address that receives ownership and non-pool tokens.
     */
    constructor(
        uint256 totalSupply_,
        uint256 rewardPoolAmount_,
        address initialOwner
    ) ERC20("GoldPulse", "GP") Ownable(initialOwner) {
        if (rewardPoolAmount_ == 0 || rewardPoolAmount_ > totalSupply_) {
            revert InvalidRewardPoolAmount();
        }

        initialRewardPool = rewardPoolAmount_;
        _rewardPoolRemaining = rewardPoolAmount_;

        // Mint owner's share to the initial owner
        _mint(initialOwner, totalSupply_ - rewardPoolAmount_);

        // Mint reward pool share to this contract
        _mint(address(this), rewardPoolAmount_);
    }

    /**
     * @notice Distribute rewards from the pool to multiple recipients.
     * @param recipients Array of recipient addresses.
     * @param amounts Array of token amounts (in wei) for each recipient.
     */
    function distributeRewards(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external onlyOwner {
        if (recipients.length == 0) {
            revert EmptyArrays();
        }
        if (recipients.length != amounts.length) {
            revert ArrayLengthMismatch();
        }
        if (recipients.length > MAX_BATCH_SIZE) {
            revert BatchTooLarge(recipients.length, MAX_BATCH_SIZE);
        }

        uint256 totalAmount = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            totalAmount += amounts[i];
        }

        if (totalAmount > _rewardPoolRemaining) {
            revert InsufficientRewardPool(totalAmount, _rewardPoolRemaining);
        }

        // Effects: update state before transfers (CEI pattern)
        _rewardPoolRemaining -= totalAmount;

        // Interactions: transfer tokens
        for (uint256 i = 0; i < recipients.length; i++) {
            if (recipients[i] == address(0)) {
                revert ZeroAddressRecipient(i);
            }
            if (recipients[i] == address(this)) {
                revert SelfDistribution(i);
            }
            _transfer(address(this), recipients[i], amounts[i]);
        }

        emit RewardsDistributed(totalAmount, recipients.length);
    }

    /**
     * @notice Returns the remaining reward pool balance.
     */
    function rewardPoolRemaining() external view returns (uint256) {
        return _rewardPoolRemaining;
    }

    /**
     * @notice Disabled to prevent permanently locking the reward pool.
     */
    function renounceOwnership() public pure override {
        revert("GoldPulse: cannot renounce ownership");
    }
}

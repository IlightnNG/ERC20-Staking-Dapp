// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/security/Pausable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Staking
 * @author ERC20 Staking DApp
 * @notice 用户存入 StakingToken，按时间线性获得同种代币奖励；可随时取回本金并领取已产生的奖励。
 * @dev 使用「全局累计 rewardPerToken + 每用户待领 rewards」的经典模型，防止重入与精度问题。
 *      支持紧急暂停：pause 后禁止质押、取回、领取，仅管理员可 pause/unpause。
 *
 * 面试可讲：与交易所「充值=转入+事件」「提现=校验+转出」的流程对应；SafeERC20、ReentrancyGuard、Pausable 的用途。
 */
contract Staking is ReentrancyGuard, Pausable, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable stakingToken;
    /// @notice 每秒向整个质押池发放的奖励数量（18 位小数）
    uint256 public rewardRate;
    /// @notice 上次更新累计 rewardPerToken 的时间戳
    uint256 public lastUpdateTime;
    /// @notice 累计的「每单位质押可领取的奖励」（乘以 1e18 避免小数）
    uint256 public rewardPerTokenStored;
    /// @notice 当前总质押量
    uint256 public totalStaked;

    /// @notice 用户已质押数量
    mapping(address => uint256) public balanceOf;
    /// @notice 用户上次更新时对应的 rewardPerToken，用于计算新增待领奖励
    mapping(address => uint256) public userRewardPerTokenPaid;
    /// @notice 用户待领取的奖励（已计算好、尚未 transfer 的部分）
    mapping(address => uint256) public rewards;

    /* ---------- 事件：便于前端与链下索引，交易所也依赖类似事件做充值/提现确认 ---------- */
    event Staked(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event RewardClaimed(address indexed user, uint256 amount);
    event RewardRateUpdated(uint256 oldRate, uint256 newRate);

    constructor(address _stakingToken) Ownable() Pausable() {
        require(_stakingToken != address(0), "Staking: zero token");
        stakingToken = IERC20(_stakingToken);
        lastUpdateTime = block.timestamp;
    }

    /**
     * @notice 当前「每 1e18 单位质押累计可领奖励」（用于计算某用户的新增奖励）
     */
    function rewardPerToken() public view returns (uint256) {
        if (totalStaked == 0) return rewardPerTokenStored;
        return
            rewardPerTokenStored +
            ((block.timestamp - lastUpdateTime) * rewardRate * 1e18) /
            totalStaked;
    }

    /**
     * @notice 某用户当前已产生、尚未领取的奖励
     */
    function earned(address account) public view returns (uint256) {
        return
            (balanceOf[account] *
                (rewardPerToken() - userRewardPerTokenPaid[account])) /
            1e18 +
            rewards[account];
    }

    /**
     * @notice 在修改用户质押或发放奖励前，先更新该用户的待领奖励与全局累计值（防止漏算/重复算）
     */
    modifier updateReward(address account) {
        rewardPerTokenStored = rewardPerToken();
        lastUpdateTime = block.timestamp;
        if (account != address(0)) {
            rewards[account] = earned(account);
            userRewardPerTokenPaid[account] = rewardPerTokenStored;
        }
        _;
    }

    /**
     * @notice 质押：将代币转入本合约，并开始按 rewardRate 累计奖励
     * @param amount 质押数量（18 位小数）
     */
    function stake(
        uint256 amount
    ) external nonReentrant whenNotPaused updateReward(msg.sender) {
        require(amount > 0, "Staking: zero amount");
        balanceOf[msg.sender] += amount;
        totalStaked += amount;
        stakingToken.safeTransferFrom(msg.sender, address(this), amount);
        emit Staked(msg.sender, amount);
    }

    /**
     * @notice 取回质押：从合约转出代币给用户，并更新奖励计算
     * @param amount 取回数量
     */
    function withdraw(
        uint256 amount
    ) public nonReentrant whenNotPaused updateReward(msg.sender) {
        require(amount > 0, "Staking: zero amount");
        require(
            balanceOf[msg.sender] >= amount,
            "Staking: insufficient balance"
        );
        balanceOf[msg.sender] -= amount;
        totalStaked -= amount;
        stakingToken.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @notice 领取已产生的奖励（不取回本金）
     */
    function claimReward() public nonReentrant whenNotPaused updateReward(msg.sender) {
        uint256 reward = rewards[msg.sender];
        if (reward > 0) {
            rewards[msg.sender] = 0;
            stakingToken.safeTransfer(msg.sender, reward);
            emit RewardClaimed(msg.sender, reward);
        }
    }

    /**
     * @notice 取回全部质押并领取全部奖励（便捷方法）
     */
    function exit() external {
        withdraw(balanceOf[msg.sender]);
        claimReward();
    }

    /**
     * @notice 管理员设置每秒奖励速率。部署后需由管理员调用，并确保合约内有足够代币作为奖励池
     * @param _rewardRate 每秒发放给整个池子的奖励数量（18 位小数）
     */
    function setRewardRate(uint256 _rewardRate) external onlyOwner {
        // 先更新全局累计，避免修改 rate 时漏算当前区间的奖励
        rewardPerTokenStored = rewardPerToken();
        lastUpdateTime = block.timestamp;
        uint256 oldRate = rewardRate;
        rewardRate = _rewardRate;
        emit RewardRateUpdated(oldRate, _rewardRate);
    }

    /**
     * @notice 管理员紧急暂停：禁止质押、取回、领取，出问题时使用
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice 管理员解除暂停，恢复正常操作
     */
    function unpause() external onlyOwner {
        _unpause();
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Test.sol";
import {StakingToken} from "../src/StakingToken.sol";
import {Staking} from "../src/Staking.sol";

/**
 * @title StakingTest
 * @notice 覆盖：质押、取回、领取奖励、exit、边界与重入防护。面试时可说明测试思路。
 */
contract StakingTest is Test {
    StakingToken public token;
    Staking public staking;

    address public owner;
    address public alice;
    address public bob;

    uint256 constant INITIAL_SUPPLY = 1_000_000e18;
    uint256 constant REWARD_RATE = 1e18; // 每秒 1 token 给整个池子

    function setUp() public {
        owner = address(this);
        alice = makeAddr("alice");
        bob = makeAddr("bob");

        token = new StakingToken(INITIAL_SUPPLY);
        staking = new Staking(address(token));

        // 给 Staking 合约转奖励池（例如 100_000 token），并设置每秒奖励
        token.transfer(address(staking), 100_000e18);
        staking.setRewardRate(REWARD_RATE);

        // 给 alice、bob 发代币
        token.transfer(alice, 10_000e18);
        token.transfer(bob, 10_000e18);
    }

    function test_StakeAndWithdraw() public {
        vm.startPrank(alice);
        token.approve(address(staking), 1000e18);
        staking.stake(1000e18);
        assertEq(staking.balanceOf(alice), 1000e18);
        assertEq(staking.totalStaked(), 1000e18);
        assertEq(token.balanceOf(alice), 10_000e18 - 1000e18);

        staking.withdraw(500e18);
        assertEq(staking.balanceOf(alice), 500e18);
        assertEq(token.balanceOf(alice), 10_000e18 - 500e18);
        vm.stopPrank();
    }

    function test_RewardAccrualAndClaim() public {
        vm.startPrank(alice);
        token.approve(address(staking), 1000e18);
        staking.stake(1000e18);
        vm.stopPrank();

        vm.warp(block.timestamp + 10);
        vm.prank(alice);
        uint256 earned = staking.earned(alice);
        assertGt(earned, 0);

        vm.prank(alice);
        staking.claimReward();
        assertEq(staking.earned(alice), 0);
        assertGt(token.balanceOf(alice), 10_000e18 - 1000e18);
    }

    function test_Exit() public {
        vm.startPrank(alice);
        token.approve(address(staking), 1000e18);
        staking.stake(1000e18);
        vm.warp(block.timestamp + 5);
        staking.exit();
        assertEq(staking.balanceOf(alice), 0);
        assertEq(staking.earned(alice), 0);
        assertGt(token.balanceOf(alice), 10_000e18);
        vm.stopPrank();
    }

    function test_RevertWhen_StakeZero() public {
        vm.prank(alice);
        vm.expectRevert("Staking: zero amount");
        staking.stake(0);
    }

    function test_RevertWhen_WithdrawMoreThanBalance() public {
        vm.startPrank(alice);
        token.approve(address(staking), 1000e18);
        staking.stake(1000e18);
        vm.expectRevert("Staking: insufficient balance");
        staking.withdraw(1001e18);
        vm.stopPrank();
    }

    // ---------- 多用户分奖励 ----------
    /// @notice 多用户按质押占比分配奖励：alice 2/3、bob 1/3，经过时间后 earned 比例正确
    function test_MultiUser_RewardProportionalToStake() public {
        vm.startPrank(alice);
        token.approve(address(staking), 6000e18);
        staking.stake(6000e18); // 2/3
        vm.stopPrank();
        vm.startPrank(bob);
        token.approve(address(staking), 3000e18);
        staking.stake(3000e18); // 1/3
        vm.stopPrank();

        vm.warp(block.timestamp + 90); // 90 秒，池子共得 90 token
        uint256 aliceEarned = staking.earned(alice);
        uint256 bobEarned = staking.earned(bob);
        // 比例应约 2:1（允许精度误差）
        assertGt(aliceEarned, 0);
        assertGt(bobEarned, 0);
        assertApproxEqRel(aliceEarned, bobEarned * 2, 0.01e18); // 约 2 倍，1% 容差

        vm.prank(alice);
        staking.claimReward();
        vm.prank(bob);
        staking.claimReward();
        assertEq(staking.earned(alice), 0);
        assertEq(staking.earned(bob), 0);
    }

    /// @notice 多用户：一人退出后，另一人占比变大，后续奖励全归剩余用户
    function test_MultiUser_OneExits_OtherGetsSubsequentRewards() public {
        vm.prank(alice);
        token.approve(address(staking), 5000e18);
        vm.prank(alice);
        staking.stake(5000e18);
        vm.prank(bob);
        token.approve(address(staking), 5000e18);
        vm.prank(bob);
        staking.stake(5000e18);

        vm.warp(block.timestamp + 10);
        uint256 aliceBefore = staking.earned(alice);
        uint256 bobBefore = staking.earned(bob);
        assertApproxEqRel(aliceBefore, bobBefore, 0.01e18);

        vm.prank(bob);
        staking.exit(); // bob 全部取走
        assertEq(staking.totalStaked(), 5000e18);
        vm.warp(block.timestamp + 10); // 再 10 秒，池子再得 10 token，全归 alice
        uint256 aliceAfter = staking.earned(alice);
        assertGt(aliceAfter, aliceBefore);
        vm.prank(alice);
        staking.claimReward();
        assertEq(staking.earned(alice), 0);
    }

    // ---------- 改 rewardRate 前后一致性 ----------
    /// @notice 修改 rewardRate 后，前一区间按旧 rate、后一区间按新 rate，总奖励正确
    function test_SetRewardRate_Consistency() public {
        vm.prank(alice);
        token.approve(address(staking), 10_000e18);
        vm.prank(alice);
        staking.stake(10_000e18); // 仅 alice，独占池子

        vm.warp(block.timestamp + 10);
        uint256 earnedPhase1 = staking.earned(alice);
        assertEq(earnedPhase1, 10e18); // 10 秒 * 1 token/s = 10

        vm.prank(owner);
        staking.setRewardRate(2e18); // 改为每秒 2 token
        vm.warp(block.timestamp + 10);
        uint256 earnedTotal = staking.earned(alice);
        assertEq(earnedTotal, 10e18 + 20e18); // 10 + 20 = 30

        vm.prank(alice);
        staking.claimReward();
        assertEq(token.balanceOf(alice), 30e18); // 仅领取奖励 30，本金仍在合约中质押
        assertEq(staking.earned(alice), 0);
    }

    /// @notice rewardRate 设为 0 后，时间流逝不再产生新奖励，已有奖励仍可领取
    function test_SetRewardRateToZero_StopsAccrual() public {
        vm.prank(alice);
        token.approve(address(staking), 1000e18);
        vm.prank(alice);
        staking.stake(1000e18);
        vm.warp(block.timestamp + 5);
        uint256 earnedBefore = staking.earned(alice);
        assertGt(earnedBefore, 0);

        vm.prank(owner);
        staking.setRewardRate(0);
        vm.warp(block.timestamp + 100);
        uint256 earnedAfter = staking.earned(alice);
        assertEq(earnedAfter, earnedBefore); // 不再增长
        vm.prank(alice);
        staking.claimReward();
        assertEq(staking.earned(alice), 0);
    }

    // ---------- 边界情况 ----------
    function test_RevertWhen_WithdrawZero() public {
        vm.startPrank(alice);
        token.approve(address(staking), 1000e18);
        staking.stake(1000e18);
        vm.expectRevert("Staking: zero amount");
        staking.withdraw(0);
        vm.stopPrank();
    }

    /// @notice 无待领奖励时 claimReward 不 revert，只是不转账
    function test_ClaimReward_WhenZeroReward_NoRevert() public {
        vm.prank(alice);
        staking.claimReward(); // 从未质押，earned=0
        vm.prank(alice);
        token.approve(address(staking), 1000e18);
        vm.prank(alice);
        staking.stake(1000e18);
        vm.prank(alice);
        staking.claimReward(); // 刚质押，earned=0
    }

    /// @notice totalStaked 为 0 时 rewardPerToken 不随时间增长（不除零、不错误累加）
    function test_RewardPerToken_WhenTotalStakedZero_DoesNotAdvance() public {
        uint256 rpt0 = staking.rewardPerTokenStored();
        vm.warp(block.timestamp + 100);
        assertEq(staking.rewardPerToken(), rpt0);
    }

    // ---------- 暂停机制 ----------
    function test_RevertWhen_StakeWhilePaused() public {
        vm.prank(owner);
        staking.pause();
        vm.startPrank(alice);
        token.approve(address(staking), 1000e18);
        vm.expectRevert("Pausable: paused");
        staking.stake(1000e18);
        vm.stopPrank();
    }

    function test_RevertWhen_WithdrawWhilePaused() public {
        vm.prank(alice);
        token.approve(address(staking), 1000e18);
        vm.prank(alice);
        staking.stake(1000e18);
        vm.prank(owner);
        staking.pause();
        vm.prank(alice);
        vm.expectRevert("Pausable: paused");
        staking.withdraw(500e18);
    }

    function test_RevertWhen_ClaimRewardWhilePaused() public {
        vm.prank(alice);
        token.approve(address(staking), 1000e18);
        vm.prank(alice);
        staking.stake(1000e18);
        vm.warp(block.timestamp + 10);
        vm.prank(owner);
        staking.pause();
        vm.prank(alice);
        vm.expectRevert("Pausable: paused");
        staking.claimReward();
    }

    function test_Unpause_RestoresOperations() public {
        vm.prank(owner);
        staking.pause();
        vm.prank(alice);
        token.approve(address(staking), 1000e18);
        vm.prank(alice);
        vm.expectRevert("Pausable: paused");
        staking.stake(1000e18);

        vm.prank(owner);
        staking.unpause();
        vm.prank(alice);
        staking.stake(1000e18);
        assertEq(staking.balanceOf(alice), 1000e18);
    }

    function test_OnlyOwner_CanPauseUnpause() public {
        vm.prank(alice);
        vm.expectRevert();
        staking.pause();
        vm.prank(owner);
        staking.pause();
        vm.prank(alice);
        vm.expectRevert();
        staking.unpause();
        vm.prank(owner);
        staking.unpause();
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import {StakingToken} from "../src/StakingToken.sol";
import {Staking} from "../src/Staking.sol";

/**
 * @title Deploy
 * @notice 一键部署：铸造代币 -> 部署 Staking -> 向 Staking 转入奖励池 -> 设置 rewardRate。
 * 本地：forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
 */
contract Deploy is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envOr(
            "PRIVATE_KEY",
            uint256(
                0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
            )
        );

        vm.startBroadcast(deployerPrivateKey);

        uint256 initialSupply = 1_000_000 * 1e18;
        StakingToken token = new StakingToken(initialSupply);
        Staking staking = new Staking(address(token));

        uint256 rewardPool = 100_000 * 1e18;
        token.transfer(address(staking), rewardPool);
        staking.setRewardRate(3.17e14); //目标APR 10%

        vm.stopBroadcast();

        console.log("StakingToken:", address(token));
        console.log("Staking:", address(staking));
    }
}

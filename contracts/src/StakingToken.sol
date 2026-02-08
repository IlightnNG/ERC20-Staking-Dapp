// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title StakingToken
 * @author ERC20 Staking DApp
 * @notice 质押与奖励使用的 ERC20 代币。用户将本代币质押到 Staking 合约后可获得同种代币奖励。
 * @dev 继承 OpenZeppelin ERC20 + Ownable，部署时铸造初始供应量给部署者，便于本地测试与演示。
 *
 * 面试可讲：ERC20 标准接口（transfer、approve、allowance）、Transfer/Approval 事件与交易所充值识别的关系。
 */
contract StakingToken is ERC20, Ownable {
    /**
     * @notice 部署时铸造初始供应量到部署者地址
     * @param initialSupply 初始供应量（通常用 18 位小数，例如 1e27 表示 10 亿枚）
     */
    constructor(uint256 initialSupply) ERC20("Staking Token", "STK") Ownable() {
        // 将初始供应量全部铸造给部署者，部署者之后可向 Staking 合约转入代币作为奖励池
        _mint(msg.sender, initialSupply);
    }

    /**
     * @notice 仅管理员可调用的铸造函数，用于测试或后续扩展（如奖励池补充）
     * @param to 接收地址
     * @param amount 数量（18 位小数）
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}

# ERC20 Staking DApp

基于 EVM 的**代币质押 DApp**：用户将 ERC20（STK）质押到智能合约，按时间线性获得同种代币奖励，支持随时取回本金与领取奖励。已部署至 **Sepolia 测试网**，可直接连接 MetaMask 体验。

---

## 在线体验

- **Sepolia 测试网**：连接 MetaMask 并切换到 Sepolia 后即可使用（部署者账户持有初始 STK，可进行质押/取回/领奖）。
- 若已将前端部署至 Vercel/Netlify，可在此处填写在线地址，例如：`https://your-app.vercel.app`。

---

## 技术栈

| 层级     | 技术 |
|----------|------|
| 智能合约 | Solidity 0.8.x、[Foundry](https://getfoundry.sh)、OpenZeppelin（ERC20、ReentrancyGuard、SafeERC20、Ownable、Pausable） |
| 前端     | React、TypeScript、Vite、ethers.js v6、MetaMask（EIP-1193） |
| 测试网   | 本地 Anvil、Sepolia |

---

## 环境要求

- Node.js 18+
- [Foundry](https://book.getfoundry.sh/getting-started/installation)（`forge`、`anvil`、`cast`）
- 浏览器 + [MetaMask](https://metamask.io/)

---

## 快速开始（Sepolia 测试网）

1. **克隆并安装依赖**
   ```bash
   git clone <你的仓库地址>
   cd erc20-staking-dapp
   cd frontend && npm install && cd ..
   ```

2. **配置前端环境变量**  
   复制 `frontend/.env.example` 为 `frontend/.env`，填入已部署的合约地址（若你自行部署，见下方「部署到 Sepolia」）：
   ```env
   VITE_RPC_URL=https://ethereum-sepolia.publicnode.com
   VITE_CHAIN_ID=11155111
   VITE_STAKING_TOKEN_ADDRESS=0x...   # StakingToken 合约地址
   VITE_STAKING_ADDRESS=0x...         # Staking 合约地址
   ```

3. **启动前端**
   ```bash
   cd frontend && npm run dev
   ```
   打开 http://localhost:5173，连接 MetaMask，若未添加 Sepolia 网络，点击「切换到链 11155111」按提示添加后即可质押、取回、领取奖励。

---

## 本地开发（Anvil）

1. **合约**
   ```bash
   cd contracts
   npm install
   forge build
   forge test -vv
   ```
   新开终端运行 `anvil`，再在另一终端执行：
   ```bash
   cd contracts
   forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
   ```
   记下输出的 `StakingToken` 和 `Staking` 地址。

2. **前端**  
   在 `frontend/.env` 中设置本地链与上述地址：
   ```env
   VITE_RPC_URL=http://127.0.0.1:8545
   VITE_CHAIN_ID=31337
   VITE_STAKING_TOKEN_ADDRESS=0x...
   VITE_STAKING_ADDRESS=0x...
   ```
   使用 Anvil 默认第一个账户（部署者）即可拥有 STK 并操作。

---

## 部署到 Sepolia

1. 在 `contracts` 下复制 `.env.example` 为 `.env`，填入部署者私钥（仅用于测试网，勿用主网私钥）。
2. 部署者地址需有 [Sepolia ETH](https://sepoliafaucet.com/)（用于 Gas）。
3. 执行部署（推荐备用 RPC）：
   ```bash
   cd contracts
   source .env   # 或 export PRIVATE_KEY=0x...
   forge script script/Deploy.s.sol --rpc-url https://ethereum-sepolia.publicnode.com --broadcast
   ```
4. 将输出的 `StakingToken` 与 `Staking` 地址填入 `frontend/.env`（见「快速开始」）。

---

## 项目结构

```
erc20-staking-dapp/
├── contracts/              # Foundry 智能合约
│   ├── src/
│   │   ├── StakingToken.sol # ERC20 代币（STK）
│   │   └── Staking.sol      # 质押逻辑（奖励、暂停、取回）
│   ├── test/                # 单元测试（多用户、改 rate、暂停等）
│   ├── script/
│   │   ├── Deploy.s.sol     # 一键部署脚本
│   │   └── deploy-sepolia.sh
│   └── foundry.toml
├── frontend/                # React Web3 前端
│   ├── src/
│   │   ├── config/          # 链与合约地址
│   │   ├── abi/             # 合约 ABI 片段
│   │   ├── hooks/           # useWallet、useStaking
│   │   └── App.tsx
│   └── .env.example
├── docs/
│   └── PROJECT_DESIGN.md    # 项目设计与面试对标
└── README.md
```

---

## 面试可强调

- **合约**：ERC20 与事件、Staking 的 rewardPerToken 模型、OpenZeppelin 安全实践（ReentrancyGuard、SafeERC20、Pausable）、Foundry 测试与脚本化部署。
- **前端**：MetaMask 连接与链切换（含未添加网络时自动 add chain）、approve → stake 流程、交易状态与错误处理。
- **业务**：与交易所「充值/提现」链上逻辑的对应（事件、授权、合约调用）。

代码中含中文注释，便于讲解与二次开发。

---

## 推送到 Git（GitHub / Gitee）

仓库已初始化并完成首次提交（分支 `main`）。推送到远程步骤：

1. **在 GitHub / Gitee 上新建仓库**（可选：不勾选「初始化 README」）。

2. **添加远程并推送**（将 `<你的仓库地址>` 换成实际 URL，如 `https://github.com/你的用户名/erc20-staking-dapp.git`）：
   ```bash
   cd erc20-staking-dapp
   git remote add origin <你的仓库地址>
   git push -u origin main
   ```

3. 若远程默认分支是 `master` 且你本地是 `main`，可先推送并设置上游：
   ```bash
   git push -u origin main
   ```
   或在 GitHub 仓库设置中将默认分支改为 `main`。

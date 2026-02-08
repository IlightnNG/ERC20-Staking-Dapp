#!/usr/bin/env bash
# 部署到 Sepolia 测试网
# 使用前：在 contracts 目录下设置 .env 中的 PRIVATE_KEY，并确保部署者地址有 Sepolia ETH（水龙头获取）
set -e
cd "$(dirname "$0")/.."
if [ -f .env ]; then set -a; source .env; set +a; fi
RPC="${SEPOLIA_RPC_URL:-https://ethereum-sepolia.publicnode.com}"
echo "Using RPC: $RPC"
forge script script/Deploy.s.sol --rpc-url "$RPC" --broadcast

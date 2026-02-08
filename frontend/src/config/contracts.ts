/**
 * 合约地址与链配置
 * 本地 Anvil 或 Sepolia 部署后，将 Deploy 脚本输出的地址填到 .env，此处从 import.meta.env 读取
 */
const STAKING_TOKEN = import.meta.env.VITE_STAKING_TOKEN_ADDRESS as string
const STAKING = import.meta.env.VITE_STAKING_ADDRESS as string

/** 当前链 RPC（.env 或默认） */
export const RPC_URL = import.meta.env.VITE_RPC_URL || 'http://127.0.0.1:8545'
/** 当前链 ID（31337=Anvil, 11155111=Sepolia） */
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || '31337')

export const contracts = {
  stakingToken: STAKING_TOKEN || '',
  staking: STAKING || '',
} as const

export function hasContractAddresses(): boolean {
  return Boolean(STAKING_TOKEN && STAKING)
}

/** 链元数据：用于 MetaMask wallet_addEthereumChain（用户未添加该链时） */
export const CHAIN_METADATA: Record<number, { chainName: string; rpcUrls: string[]; blockExplorerUrls?: string[] }> = {
  31337: {
    chainName: 'Anvil Local',
    rpcUrls: ['http://127.0.0.1:8545'],
  },
  11155111: {
    chainName: 'Sepolia',
    rpcUrls: ['https://ethereum-sepolia.publicnode.com', 'https://rpc.sepolia.org'],
    blockExplorerUrls: ['https://sepolia.etherscan.io'],
  },
}

/** 当前链区块浏览器交易链接（无则返回空字符串，不展示链接） */
export function getBlockExplorerTxUrl(chainId: number, txHash: string): string {
  const base = CHAIN_METADATA[chainId]?.blockExplorerUrls?.[0]
  if (!base || !txHash) return ''
  return `${base.replace(/\/$/, '')}/tx/${txHash}`
}

/**
 * Staking 合约 ABI：前端用到的只读与写方法
 */
export const STAKING_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function earned(address account) view returns (uint256)',
  'function totalStaked() view returns (uint256)',
  'function rewardRate() view returns (uint256)',
  'function paused() view returns (bool)',
  'function stakingToken() view returns (address)',
  'function stake(uint256 amount)',
  'function withdraw(uint256 amount)',
  'function claimReward()',
  'function exit()',
] as const

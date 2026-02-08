/**
 * ERC20 最小 ABI：前端只需 balanceOf、approve、allowance、decimals
 * 来自 StakingToken / 标准 ERC20
 */
export const ERC20_ABI = [
  'function balanceOf(address account) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
] as const

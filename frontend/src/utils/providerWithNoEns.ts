import {
  isAddress,
  getAddress,
  BrowserProvider,
  type Eip1193Provider,
  type Networkish,
  type BrowserProviderOptions,
} from 'ethers'

/**
 * 继承 BrowserProvider，在本地链（如 Anvil 31337）上禁用 ENS 解析。
 * 仅重写 resolveName，避免用 Proxy 导致 ethers 内部访问私有方法报错。
 */
export class NoEnsBrowserProvider extends BrowserProvider {
  constructor(
    ethereum: Eip1193Provider,
    network?: Networkish,
    options?: BrowserProviderOptions
  ) {
    super(ethereum, network, options)
  }

  override async resolveName(nameOrAddress: string): Promise<string> {
    if (isAddress(nameOrAddress)) return getAddress(nameOrAddress)
    throw new Error('ENS not supported on this network')
  }
}

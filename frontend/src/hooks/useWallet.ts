/// <reference path="../vite-env.d.ts" />
import { useState, useEffect, useCallback } from 'react'
import type { BrowserProvider } from 'ethers'
import { CHAIN_ID, hasContractAddresses, CHAIN_METADATA } from '../config/contracts'
import { NoEnsBrowserProvider } from '../utils/providerWithNoEns'

/**
 * 声明 window.ethereum 类型（MetaMask 注入）
 */
declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
      on?: (event: string, handler: (...args: unknown[]) => void) => void
    }
  }
}

/**
 * useWallet：连接 MetaMask、获取账户与网络、切换链
 * 面试可讲：EIP-1193 provider、eth_requestAccounts、wallet_switchEthereumChain
 */
export function useWallet() {
  const [account, setAccount] = useState<string | null>(null)
  const [chainId, setChainId] = useState<number | null>(null)
  const [provider, setProvider] = useState<BrowserProvider | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  /** 请求连接钱包并更新 account / provider / chainId */
  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setError('未检测到 MetaMask，请安装后重试')
      return
    }
    setError(null)
    setLoading(true)
    try {
      const accounts = (await window.ethereum.request({
        method: 'eth_requestAccounts',
      })) as string[]
      if (accounts.length === 0) {
        setError('未授权账户')
        setLoading(false)
        return
      }
      const prov = new NoEnsBrowserProvider(window.ethereum)
      const network = await prov.getNetwork()
      setAccount(accounts[0])
      setProvider(prov)
      setChainId(Number(network.chainId))
    } catch (e) {
      const msg = e instanceof Error ? e.message : '连接失败'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  /** 切换到项目配置的链（Anvil 或 Sepolia）；若用户未添加该链则先添加再切换 */
  const switchChain = useCallback(async () => {
    if (!window.ethereum) return
    setError(null)
    const chainIdHex = `0x${CHAIN_ID.toString(16)}`
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: chainIdHex }],
      })
      const prov = new NoEnsBrowserProvider(window.ethereum)
      const network = await prov.getNetwork()
      setChainId(Number(network.chainId))
      setProvider(prov)
    } catch (e: unknown) {
      const err = e as { code?: number }
      if (err?.code === 4902 && CHAIN_METADATA[CHAIN_ID]) {
        try {
          const meta = CHAIN_METADATA[CHAIN_ID]
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: chainIdHex,
                chainName: meta.chainName,
                rpcUrls: meta.rpcUrls,
                blockExplorerUrls: meta.blockExplorerUrls,
              },
            ],
          })
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: chainIdHex }],
          })
          const prov = new NoEnsBrowserProvider(window.ethereum)
          const network = await prov.getNetwork()
          setChainId(Number(network.chainId))
          setProvider(prov)
        } catch (addErr) {
          const msg = addErr instanceof Error ? addErr.message : '添加网络或切换失败'
          setError(msg)
        }
      } else {
        const msg = e instanceof Error ? (e as Error).message : '切换网络失败'
        setError(msg)
      }
    }
  }, [])

  /** 断开：仅清空前端状态，MetaMask 不会真正“断开” */
  const disconnect = useCallback(() => {
    setAccount(null)
    setProvider(null)
    setChainId(null)
    setError(null)
  }, [])

  // 监听账户与链变化（用户切账号、切链）
  useEffect(() => {
    if (!window.ethereum?.on) return
    const handleAccountsChanged = (accounts: unknown) => {
      const list = accounts as string[]
      setAccount(list.length > 0 ? list[0] : null)
    }
    const handleChainChanged = () => {
      window.location.reload()
    }
    window.ethereum.on('accountsChanged', handleAccountsChanged)
    window.ethereum.on('chainChanged', handleChainChanged)
    return () => {
      window.ethereum?.on?.('accountsChanged', handleAccountsChanged)
      window.ethereum?.on?.('chainChanged', handleChainChanged)
    }
  }, [])

  // 页面加载时若已授权过，自动恢复连接状态
  useEffect(() => {
    if (!window.ethereum) return
    window.ethereum
      .request({ method: 'eth_accounts' })
      .then((accounts: unknown) => {
        const list = accounts as string[]
        if (list.length > 0) connect()
      })
      .catch(() => {})
  }, [connect])

  const isCorrectChain = chainId === CHAIN_ID
  const hasContracts = hasContractAddresses()

  return {
    account,
    chainId,
    provider,
    error,
    loading,
    connect,
    disconnect,
    switchChain,
    isCorrectChain,
    hasContracts,
  }
}

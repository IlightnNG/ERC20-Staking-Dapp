import { useState, useEffect, useCallback } from 'react'
import { Contract, formatEther, parseEther } from 'ethers'
import { contracts } from '../config/contracts'
import { ERC20_ABI } from '../abi/erc20'
import { STAKING_ABI } from '../abi/staking'
import type { BrowserProvider } from 'ethers'

/**
 * 将合约返回的 bigint（18 位小数）格式化为可读字符串
 */
function formatToken(value: bigint): string {
    return formatEther(value)
}

/** 交易失败时转为用户可读的提示（取消/拒绝、合约地址错误等） */
function getTxErrorMessage(e: unknown): string {
    const err = e as Error & { code?: string | number; info?: { value?: string } }
    const msg = err?.message ?? '交易失败'
    if (err?.code === 'BAD_DATA' || err?.info?.value === '0x') {
        return '合约未部署或地址错误，请检查 .env 中 VITE_STAKING_TOKEN_ADDRESS 与 VITE_STAKING_ADDRESS'
    }
    const code = err?.code
    const aborted =
        code === -32603 ||
        code === 32603 ||
        code === '-32603' ||
        /aborted|rejected|cancelled|user denied|用户拒绝|取消/i.test(msg)
    if (aborted) return '您已取消或拒绝了交易'
    return msg
}

/**
 * useStaking：读取质押/奖励数据，发起 approve、stake、withdraw、claimReward
 * 面试可讲：ERC20 approve 与 transferFrom 的两步操作、交易状态与错误处理
 */
const SECONDS_PER_YEAR = 365 * 24 * 3600

export function useStaking(provider: BrowserProvider | null, account: string | null) {
    const [tokenBalance, setTokenBalance] = useState<string>('0')
    const [stakedBalance, setStakedBalance] = useState<string>('0')
    const [earnedReward, setEarnedReward] = useState<string>('0')
    const [totalStaked, setTotalStaked] = useState<string>('0')
    const [rewardRateWei, setRewardRateWei] = useState<bigint>(0n)
    const [isPaused, setIsPaused] = useState<boolean>(false)
    const [txStatus, setTxStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle')
    const [txError, setTxError] = useState<string | null>(null)
    const [lastTxHash, setLastTxHash] = useState<string | null>(null)

    /** 刷新所有只读数据；单个调用失败时用 0 兜底（如合约未部署或地址错误返回 0x） */
    const refresh = useCallback(async () => {
        if (!provider || !account || !contracts.stakingToken || !contracts.staking) return
        const token = new Contract(contracts.stakingToken, ERC20_ABI, provider)
        const staking = new Contract(contracts.staking, STAKING_ABI, provider)
        const fallback = 0n
        const read = async <T>(fn: () => Promise<T>, def: T): Promise<T> => {
            try {
                return await fn()
            } catch {
                return def
            }
        }
        const [tb, sb, earned, total, rate, paused] = await Promise.all([
            read(() => token.balanceOf(account), fallback),
            read(() => staking.balanceOf(account), fallback),
            read(() => staking.earned(account), fallback),
            read(() => staking.totalStaked(), fallback),
            read(() => staking.rewardRate(), fallback),
            read(() => staking.paused(), false),
        ])
        setTokenBalance(formatToken(tb))
        setStakedBalance(formatToken(sb))
        setEarnedReward(formatToken(earned))
        setTotalStaked(formatToken(total))
        setRewardRateWei(rate)
        setIsPaused(!!paused)
    }, [provider, account])

    /** 当前每秒奖励（整池），格式化为字符串 */
    const rewardRateFormatted = formatToken(rewardRateWei)
    /** APR%（totalStaked=0 时为 null，由 UI 显示 —） */
    const aprPercent =
        rewardRateWei > 0n && totalStaked !== '0' && Number(totalStaked) > 0
            ? (Number(rewardRateFormatted) * SECONDS_PER_YEAR / Number(totalStaked)) * 100
            : null

    useEffect(() => {
        refresh()
        const interval = setInterval(refresh, 5000)
        return () => clearInterval(interval)
    }, [refresh])

    /** 质押：先 approve 再 stake */
    const stake = useCallback(
        async (amountStr: string) => {
            if (!provider || !account) return
            const trimmed = amountStr.trim()
            if (!trimmed) {
                setTxError('请输入质押数量')
                setTxStatus('error')
                return
            }
            let amount: bigint
            try {
                amount = parseEther(trimmed)
            } catch {
                setTxError('请输入有效数量（例如 100）')
                setTxStatus('error')
                return
            }
            if (amount <= 0n) {
                setTxError('质押数量必须大于 0')
                setTxStatus('error')
                return
            }
            setTxError(null)
            setTxStatus('pending')
            setLastTxHash(null)
            try {
                const signer = await provider.getSigner()
                const token = new Contract(contracts.stakingToken, ERC20_ABI, signer)
                const staking = new Contract(contracts.staking, STAKING_ABI, signer)
                let allowance = 0n
                try {
                    allowance = await token.allowance(account, contracts.staking)
                } catch {
                    // 合约未部署或地址错误时 RPC 返回 0x，按额度不足处理，下面会走 approve
                }
                if (allowance < amount) {
                    const approveTx = await token.approve(contracts.staking, amount)
                    await approveTx.wait()
                }
                const tx = await staking.stake(amount)
                const receipt = await tx.wait()
                setLastTxHash(receipt?.hash ?? tx.hash)
                setTxStatus('success')
                await refresh()
            } catch (e) {
                setTxError(getTxErrorMessage(e))
                setTxStatus('error')
            }
        },
        [provider, account, refresh]
    )

    /** 取回质押 */
    const withdraw = useCallback(
        async (amountStr: string) => {
            if (!provider || !account) return
            const trimmed = amountStr.trim()
            if (!trimmed) {
                setTxError('请输入取回数量')
                setTxStatus('error')
                return
            }
            let amount: bigint
            try {
                amount = parseEther(trimmed)
            } catch {
                setTxError('请输入有效数量（例如 100）')
                setTxStatus('error')
                return
            }
            if (amount <= 0n) {
                setTxError('取回数量必须大于 0')
                setTxStatus('error')
                return
            }
            setTxError(null)
            setTxStatus('pending')
            setLastTxHash(null)
            try {
                const signer = await provider.getSigner()
                const staking = new Contract(contracts.staking, STAKING_ABI, signer)
                const tx = await staking.withdraw(amount)
                const receipt = await tx.wait()
                setLastTxHash(receipt?.hash ?? tx.hash)
                setTxStatus('success')
                await refresh()
            } catch (e) {
                setTxError(getTxErrorMessage(e))
                setTxStatus('error')
            }
        },
        [provider, account, refresh]
    )

    /** 领取奖励 */
    const claimReward = useCallback(async () => {
        if (!provider || !account) return
        setTxStatus('pending')
        setTxError(null)
        setLastTxHash(null)
        try {
            const signer = await provider.getSigner()
            const staking = new Contract(contracts.staking, STAKING_ABI, signer)
            const tx = await staking.claimReward()
            const receipt = await tx.wait()
            setLastTxHash(receipt?.hash ?? tx.hash)
            setTxStatus('success')
            await refresh()
        } catch (e) {
            setTxError(getTxErrorMessage(e))
            setTxStatus('error')
        }
    }, [provider, account, refresh])

    /** 一键退出：取回全部质押并领取全部奖励 */
    const exit = useCallback(async () => {
        if (!provider || !account) return
        setTxStatus('pending')
        setTxError(null)
        setLastTxHash(null)
        try {
            const signer = await provider.getSigner()
            const staking = new Contract(contracts.staking, STAKING_ABI, signer)
            const tx = await staking.exit()
            const receipt = await tx.wait()
            setLastTxHash(receipt?.hash ?? tx.hash)
            setTxStatus('success')
            await refresh()
        } catch (e) {
            setTxError(getTxErrorMessage(e))
            setTxStatus('error')
        }
    }, [provider, account, refresh])

    return {
        tokenBalance,
        stakedBalance,
        earnedReward,
        totalStaked,
        rewardRateFormatted,
        aprPercent,
        isPaused,
        txStatus,
        txError,
        lastTxHash,
        stake,
        withdraw,
        claimReward,
        exit,
        refresh,
    }
}

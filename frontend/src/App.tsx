import { useState } from 'react'
import { useWallet } from './hooks/useWallet'
import { useStaking } from './hooks/useStaking'
import { CHAIN_ID, getBlockExplorerTxUrl } from './config/contracts'

/**
 * App：根组件，组合 useWallet 与 useStaking，渲染连接钱包、切换链、质押/取回/领取 UI
 */
function App() {
  const {
    account,
    provider,
    error: walletError,
    loading: walletLoading,
    connect,
    disconnect,
    switchChain,
    isCorrectChain,
    hasContracts,
  } = useWallet()

  const {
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
  } = useStaking(provider, account)

  const blockExplorerTxUrl = lastTxHash ? getBlockExplorerTxUrl(CHAIN_ID, lastTxHash) : ''

  const [stakeAmount, setStakeAmount] = useState('')
  const [withdrawAmount, setWithdrawAmount] = useState('')

  return (
    <div className="app-container">
      <header className="app-header">
        <h1 className="app-title">HP's ERC20 Staking</h1>
        <p className="app-subtitle">
          连接 MetaMask，质押 STK 代币并领取奖励。
        </p>
      </header>

      {!hasContracts && (
        <div className="alert alert-warning">
          请在 frontend/.env 中配置 VITE_STAKING_TOKEN_ADDRESS 和 VITE_STAKING_ADDRESS（运行部署脚本后复制）。
        </div>
      )}

      <section className="wallet-section">
        {!account ? (
          <div className="connect-wrap">
            <button
              type="button"
              className="btn btn-primary btn-connect"
              onClick={connect}
              disabled={walletLoading}
            >
              {walletLoading ? '连接中…' : '连接 MetaMask'}
            </button>
          </div>
        ) : (
          <div className="wallet-card">
            <div className="wallet-address-row">
              <span className="wallet-address-label">地址</span>
              <code className="wallet-address-value">
                {account.slice(0, 6)}…{account.slice(-4)}
              </code>
            </div>
            <div className="wallet-actions">
              {!isCorrectChain && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={switchChain}
                >
                  切换到链 {CHAIN_ID}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={disconnect}
              >
                断开
              </button>
            </div>
          </div>
        )}
      </section>

      {walletError && (
        <div className="alert alert-error">{walletError}</div>
      )}

      {account && isCorrectChain && hasContracts && (
        <div className="staking-card">
          <div className="staking-card-header">
            <h2 className="staking-card-title">质押信息</h2>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => refresh()}
              disabled={txStatus === 'pending'}
            >
              刷新
            </button>
          </div>

          {isPaused && (
            <div className="alert alert-warning alert-paused">
              合约已暂停
            </div>
          )}

          <ul className="stats-list">
            <li className="stats-item">
              <span className="stats-item-label">钱包 STK 余额</span>
              <span className="stats-item-value">{tokenBalance}</span>
            </li>
            <li className="stats-item">
              <span className="stats-item-label">已质押</span>
              <span className="stats-item-value">{stakedBalance}</span>
            </li>
            <li className="stats-item">
              <span className="stats-item-label">待领奖励</span>
              <span className="stats-item-value">{earnedReward}</span>
            </li>
            <li className="stats-item">
              <span className="stats-item-label">池子总质押</span>
              <span className="stats-item-value">{totalStaked}</span>
            </li>
            <li className="stats-item">
              <span className="stats-item-label">当前每秒奖励（整池）</span>
              <span className="stats-item-value">{rewardRateFormatted} STK/s</span>
            </li>
            <li className="stats-item">
              <span className="stats-item-label">APR</span>
              <span className="stats-item-value">
                {aprPercent != null ? `${aprPercent.toFixed(2)}%` : '—'}
              </span>
            </li>
          </ul>

          {Number(tokenBalance) === 0 && (
            <p className="help-text">
              本地测试请使用 Anvil 默认第一个账户（与部署脚本相同），该账户拥有初始 STK；其他账户余额为 0。
            </p>
          )}

          <div className="divider" />

          <div className="form-group">
            <label className="form-label">质押数量</label>
            <div className="form-row">
              <input
                type="text"
                className="input"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                placeholder="例如 100"
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => stake(stakeAmount)}
                disabled={txStatus === 'pending' || isPaused || !stakeAmount.trim()}
              >
                {txStatus === 'pending' ? '处理中…' : '质押'}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">取回数量</label>
            <div className="form-row">
              <input
                type="text"
                className="input"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="例如 100"
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => withdraw(withdrawAmount)}
                disabled={txStatus === 'pending' || isPaused || !withdrawAmount.trim()}
              >
                {txStatus === 'pending' ? '处理中…' : '取回'}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">奖励与退出</label>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={claimReward}
                disabled={txStatus === 'pending' || isPaused || Number(earnedReward) <= 0}
              >
                领取奖励
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={exit}
                disabled={txStatus === 'pending' || isPaused || Number(stakedBalance) <= 0}
              >
                一键退出
              </button>
            </div>
          </div>

          {txStatus === 'success' && (
            <div className="alert alert-success">
              交易成功
              {blockExplorerTxUrl && (
                <>
                  {' · '}
                  <a
                    href={blockExplorerTxUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tx-explorer-link"
                  >
                    在区块浏览器中查看
                  </a>
                </>
              )}
            </div>
          )}
          {txError && (
            <div className="alert alert-error">{txError}</div>
          )}
        </div>
      )}
    </div>
  )
}

export default App

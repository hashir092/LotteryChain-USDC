import { useEffect, useState, useCallback } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { fetchLotteryState, fetchRoundInfo } from '../services/lotteryService';
import { formatUsdc, formatAddress } from '../config/networks';
import Skeleton from '../components/Skeleton';

export default function Winners() {
  const { lotteryContract, network } = useWallet();
  const [state, setState] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!lotteryContract) {
      setLoading(false);
      return;
    }
    try {
      const s = await fetchLotteryState(lotteryContract);
      setState(s);
      const rounds = [];
      // Look back up to current round
      const max = Math.min(s.round, 20);
      for (let r = s.round; r >= 1 && rounds.length < 15; r--) {
        const info = await fetchRoundInfo(lotteryContract, r);
        if (info.winner && info.winner !== '0x0000000000000000000000000000000000000000') {
          rounds.push({ round: r, ...info });
        }
      }
      setHistory(rounds);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [lotteryContract]);

  useEffect(() => {
    load();
  }, [load]);

  const latest = history[0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="section-title mb-2">
        <span className="gradient-text">Winners</span>
      </h1>
      <p className="text-text-secondary mb-10">
        Only verified on-chain winners are shown. No simulated results.
      </p>

      {!network?.lotteryAddress && (
        <div className="glass-card p-6 text-center text-text-secondary">
          Contract not configured. Deploy and set the lottery address to see winners.
        </div>
      )}

      {loading && (
        <>
          <div className="glass-card p-8 mb-10 border-accent-cyan/20">
            <Skeleton className="h-3 w-28 mb-3" />
            <Skeleton className="h-8 w-40 mb-6" />
            <div className="grid sm:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  <Skeleton className="h-3 w-20 mb-2" />
                  <Skeleton className="h-5 w-32" />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="glass-card p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-3 w-14" />
              </div>
            ))}
          </div>
        </>
      )}

      {!loading && history.length === 0 && network?.lotteryAddress && (
        <div className="glass-card p-10 text-center">
          <div className="text-4xl mb-4">🏆</div>
          <p className="text-text-secondary">No winners yet. Be the first to win!</p>
        </div>
      )}

      {latest && (
        <div className="glass-card p-8 mb-10 border-accent-cyan/20 shadow-glow">
          <div className="text-xs uppercase tracking-wider text-accent-cyan mb-2">Latest Winner</div>
          <div className="font-display text-2xl md:text-3xl font-bold mb-4">
            Round #{latest.round}
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <div className="stat-label">Winner</div>
              <div className="font-mono text-sm mt-1">{formatAddress(latest.winner)}</div>
            </div>
            <div>
              <div className="stat-label">Prize</div>
              <div className="stat-value text-accent-cyan text-xl mt-1">
                {formatUsdc(latest.prize)} USDC
              </div>
            </div>
            <div>
              <div className="stat-label">Claimed</div>
              <div className="mt-1">{latest.claimed ? '✅ Yes' : '⏳ Pending'}</div>
            </div>
          </div>
        </div>
      )}

      {history.length > 1 && (
        <div>
          <h2 className="font-display text-xl font-semibold mb-4">Previous Winners</h2>
          <div className="space-y-3">
            {history.slice(1).map((h) => (
              <div key={h.round} className="glass-card p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="font-medium">Round #{h.round}</div>
                <div className="font-mono text-sm text-text-secondary">{formatAddress(h.winner)}</div>
                <div className="text-accent-cyan font-semibold">{formatUsdc(h.prize)} USDC</div>
                <div className="text-xs text-text-muted">{h.claimed ? 'Claimed' : 'Unclaimed'}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

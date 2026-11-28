import { useEffect, useState, useCallback } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { fetchLotteryState, fetchUserTickets, fetchRoundInfo, claimPrize } from '../services/lotteryService';
import { formatUsdc, formatEth, formatAddress } from '../config/networks';
import Skeleton from '../components/Skeleton';
import toast from 'react-hot-toast';

export default function MyAccount() {
  const {
    isConnected,
    connect,
    account,
    ethBalance,
    usdcBalance,
    usdcDecimals,
    lotteryContract,
    network,
    refreshBalances,
  } = useWallet();

  const [state, setState] = useState(null);
  const [myTickets, setMyTickets] = useState(0n);
  const [claimable, setClaimable] = useState([]);
  const [history, setHistory] = useState([]);
  const [claiming, setClaiming] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!lotteryContract || !account) return;
    try {
      const s = await fetchLotteryState(lotteryContract);
      setState(s);
      if (s) {
        const t = await fetchUserTickets(lotteryContract, s.round, account);
        setMyTickets(t);

        const claimableRounds = [];
        const hist = [];
        for (let r = s.round; r >= 1 && hist.length < 10; r--) {
          const info = await fetchRoundInfo(lotteryContract, r);
          const tickets = await fetchUserTickets(lotteryContract, r, account);
          if (tickets > 0n) {
            hist.push({ round: r, tickets: Number(tickets), ...info });
          }
          if (
            info.winner &&
            info.winner.toLowerCase() === account.toLowerCase() &&
            !info.claimed
          ) {
            claimableRounds.push({ round: r, ...info });
          }
        }
        setClaimable(claimableRounds);
        setHistory(hist);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [lotteryContract, account]);

  useEffect(() => {
    load();
  }, [load]);

  const handleClaim = async (round) => {
    setClaiming(round);
    try {
      const hash = await claimPrize(lotteryContract, round);
      toast.success(`Prize claimed! Tx: ${formatAddress(hash)}`);
      await refreshBalances();
      await load();
    } catch (err) {
      toast.error(err?.reason || err?.message || 'Claim failed');
    } finally {
      setClaiming(null);
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <h1 className="section-title mb-4">My Account</h1>
        <p className="text-text-secondary mb-8">Connect your wallet to view balances, tickets and prizes.</p>
        <button onClick={connect} className="btn-primary">Connect Wallet</button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="section-title mb-8">
        My <span className="gradient-text">Account</span>
      </h1>

      {/* Wallet info */}
      <div className="glass-card p-6 mb-8">
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <div className="stat-label mb-1">Wallet</div>
            <div className="font-mono text-sm break-all">{account}</div>
          </div>
          <div>
            <div className="stat-label mb-1">Network</div>
            <div>{network?.name || 'Unknown'}</div>
          </div>
          <div>
            <div className="stat-label mb-1">USDC Balance</div>
            <div className="stat-value text-accent-cyan text-xl">
              {formatUsdc(usdcBalance, usdcDecimals)} USDC
            </div>
          </div>
          <div>
            <div className="stat-label mb-1">ETH (gas)</div>
            <div className="stat-value text-xl">{formatEth(ethBalance)} ETH</div>
          </div>
        </div>
      </div>

      {/* Current tickets */}
      <div className="glass-card p-6 mb-8">
        <div className="stat-label mb-1">Tickets in current round (#{state?.round || '—'})</div>
        <div className="stat-value text-accent-blue">
          {loading && !state ? <Skeleton className="h-7 w-16" /> : myTickets.toString()}
        </div>
      </div>

      {/* Claimable prizes */}
      {claimable.length > 0 && (
        <div className="glass-card p-6 mb-8 border-accent-cyan/30 shadow-glow">
          <h2 className="font-display text-lg font-semibold mb-4 text-accent-cyan">Claimable Prizes</h2>
          <div className="space-y-3">
            {claimable.map((c) => (
              <div key={c.round} className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <span className="font-medium">Round #{c.round}</span>
                  <span className="ml-3 text-accent-cyan font-semibold">
                    {formatUsdc(c.prize)} USDC
                  </span>
                </div>
                <button
                  onClick={() => handleClaim(c.round)}
                  disabled={claiming === c.round}
                  className="btn-primary text-sm py-2"
                >
                  {claiming === c.round ? 'Claiming…' : 'Claim Prize'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History */}
      <div>
        <h2 className="font-display text-lg font-semibold mb-4">Participation History</h2>
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="glass-card p-4 flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="glass-card p-6 text-text-secondary text-center">
            No tickets purchased yet.
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.round} className="glass-card p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="font-medium">Round #{h.round}</span>
                <span>{h.tickets} ticket{h.tickets > 1 ? 's' : ''}</span>
                <span className="text-text-secondary">
                  {['Open', 'Closed', 'Drawn'][h.status] || '—'}
                </span>
                {h.winner && h.winner.toLowerCase() === account.toLowerCase() && (
                  <span className="text-accent-cyan font-semibold">🏆 Winner</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

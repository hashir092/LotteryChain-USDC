import { useEffect, useState, useCallback } from 'react';
import { useWallet } from '../contexts/WalletContext';
import {
  fetchLotteryState,
  adminStartRound,
  adminCloseRound,
  adminDrawWinner,
  adminSetTicketPrice,
  adminDrawWinnerFor,
  DRAW_TIMEOUT_SECONDS,
} from '../services/lotteryService';
import { formatUsdc, formatAddress } from '../config/networks';
import Skeleton from '../components/Skeleton';
import toast from 'react-hot-toast';
import { parseUnits } from 'ethers';

export default function Admin() {
  const { isConnected, connect, account, lotteryContract, network } = useWallet();
  const [state, setState] = useState(null);
  const [owner, setOwner] = useState(null);
  const [loading, setLoading] = useState(false);
  const [seed, setSeed] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [duration, setDuration] = useState('604800'); // 7 days
  const [manualWinner, setManualWinner] = useState('');
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  const load = useCallback(async () => {
    if (!lotteryContract) return;
    try {
      const s = await fetchLotteryState(lotteryContract);
      setState(s);
      const o = await lotteryContract.owner();
      setOwner(o);
    } catch (e) {
      console.error(e);
    }
  }, [lotteryContract]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const manualUnlockAt = state?.status === 1 ? (state.closedAt || 0) + DRAW_TIMEOUT_SECONDS : 0;
  const manualRemaining = manualUnlockAt ? Math.max(0, manualUnlockAt - now) : 0;

  const isOwner = owner && account && owner.toLowerCase() === account.toLowerCase();

  const run = async (fn, successMsg) => {
    setLoading(true);
    try {
      await fn();
      toast.success(successMsg);
      await load();
    } catch (err) {
      toast.error(err?.reason || err?.shortMessage || err?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <h1 className="section-title mb-4">Admin</h1>
        <p className="text-text-secondary mb-8">Connect the owner wallet to manage the lottery.</p>
        <button onClick={connect} className="btn-primary">Connect Wallet</button>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <h1 className="section-title mb-4">Admin</h1>
        <p className="text-text-secondary">
          Connected wallet is not the contract owner.
          {owner && (
            <span className="block mt-2 text-xs font-mono text-text-muted">
              Owner: {owner}
            </span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="section-title mb-2">
        Admin <span className="gradient-text">Dashboard</span>
      </h1>
      <p className="text-text-secondary mb-8">
        All actions are protected by the Solidity Ownable modifier.
      </p>

      {/* On / Off switch — owner only */}
      <div
        className={`glass-card p-6 mb-8 border ${
          state?.status === 0 ? 'border-accent-cyan/40' : 'border-amber-500/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="stat-label">Lottery</div>
            <div
              className={`font-display text-2xl font-semibold ${
                state?.status === 0 ? 'text-accent-cyan' : 'text-amber-300'
              }`}
            >
              {state ? (
                state.status === 0 ? (
                  'ON — accepting tickets'
                ) : (
                  'OFF — not accepting tickets'
                )
              ) : (
                <Skeleton className="h-7 w-56 my-1" />
              )}
            </div>
            <p className="text-xs text-text-muted mt-1">
              Admin wallet: {formatAddress(account)} — the key that deployed the contract.
            </p>
          </div>
          <button
            disabled={loading || !state || state.status === 0}
            onClick={() =>
              run(
                () => adminStartRound(lotteryContract, parseInt(duration, 10) || 0),
                'Lottery turned ON'
              )
            }
            className="btn-primary"
          >
            {state?.status === 0 ? 'Lottery is ON' : 'Turn Lottery ON'}
          </button>
        </div>
      </div>

      {/* Current state */}
      <div className="glass-card p-6 mb-8 grid sm:grid-cols-2 gap-4">
        <div>
          <div className="stat-label">Round</div>
          <div className="stat-value text-xl">
            {state ? `#${state.round}` : <Skeleton className="h-6 w-14" />}
          </div>
        </div>
        <div>
          <div className="stat-label">Status</div>
          <div className="stat-value text-xl">
            {state ? ['Open', 'Closed', 'Drawn'][state.status] : <Skeleton className="h-6 w-20" />}
          </div>
        </div>
        <div>
          <div className="stat-label">Jackpot</div>
          <div className="stat-value text-xl text-accent-cyan">
            {state ? `${formatUsdc(state.jackpot)} USDC` : <Skeleton className="h-6 w-24" />}
          </div>
        </div>
        <div>
          <div className="stat-label">Tickets</div>
          <div className="stat-value text-xl">
            {state ? state.ticketsSold : <Skeleton className="h-6 w-12" />}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {/* Start round */}
        <div className="glass-card p-6">
          <h3 className="font-display font-semibold mb-3">Turn Lottery ON (Start New Round)</h3>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs text-text-muted block mb-1">Duration (seconds, 0 = 7 days)</label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="input-field w-40"
              />
            </div>
            <button
              disabled={loading || (state && state.status === 0)}
              onClick={() =>
                run(
                  () => adminStartRound(lotteryContract, parseInt(duration, 10) || 0),
                  'Round started'
                )
              }
              className="btn-primary"
            >
              Turn Lottery ON
            </button>
          </div>
        </div>

        {/* Close */}
        <div className="glass-card p-6">
          <h3 className="font-display font-semibold mb-3">Close Entries</h3>
          <button
            disabled={loading || state?.status !== 0}
            onClick={() => run(() => adminCloseRound(lotteryContract), 'Round closed')}
            className="btn-secondary"
          >
            Close Round
          </button>
        </div>

        {/* Draw */}
        <div className="glass-card p-6">
          <h3 className="font-display font-semibold mb-3">Draw Winner</h3>
          <p className="text-xs text-text-muted mb-3">
            Provide a high-entropy seed. Combined with block.prevrandao on-chain.
          </p>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="Random seed (number or string)"
                className="input-field"
              />
            </div>
            <button
              disabled={loading || state?.status !== 1 || !seed}
              onClick={() => {
                // Convert string to uint256-ish
                let s = 0n;
                try {
                  s = BigInt(seed);
                } catch {
                  // hash the string roughly
                  for (let i = 0; i < seed.length; i++) s = (s * 31n + BigInt(seed.charCodeAt(i))) % (2n ** 256n);
                }
                run(() => adminDrawWinner(lotteryContract, s), 'Winner drawn');
              }}
              className="btn-primary"
            >
              Draw Winner
            </button>
          </div>
        </div>

        {/* Manual winner — fallback when the random draw did not run in time */}
        <div className="glass-card p-6">
          <h3 className="font-display font-semibold mb-1">Set Winner Manually (fallback)</h3>
          <p className="text-xs text-text-muted mb-3">
            {state?.status !== 1
              ? 'Close the round first.'
              : manualRemaining > 0
                ? `Unlocks ${manualRemaining}s after closing — give the random draw a chance first.`
                : 'The random draw did not happen in time. Pick a buyer from this round.'}
          </p>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[220px]">
              <input
                type="text"
                value={manualWinner}
                onChange={(e) => setManualWinner(e.target.value)}
                placeholder="0x… ticket buyer address"
                className="input-field"
              />
            </div>
            <button
              disabled={
                loading ||
                state?.status !== 1 ||
                manualRemaining > 0 ||
                !/^0x[0-9a-fA-F]{40}$/.test(manualWinner.trim())
              }
              onClick={() =>
                run(() => adminDrawWinnerFor(lotteryContract, manualWinner.trim()), 'Winner set manually')
              }
              className="btn-secondary"
            >
              Set Winner
            </button>
          </div>
        </div>

        {/* Set price */}
        <div className="glass-card p-6">
          <h3 className="font-display font-semibold mb-3">Set Ticket Price (USDC)</h3>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs text-text-muted block mb-1">New price (e.g. 10)</label>
              <input
                type="number"
                step="0.01"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="input-field w-40"
              />
            </div>
            <button
              disabled={loading || !newPrice}
              onClick={() => {
                const raw = parseUnits(newPrice, 6);
                run(() => adminSetTicketPrice(lotteryContract, raw), 'Price updated');
              }}
              className="btn-secondary"
            >
              Update Price
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

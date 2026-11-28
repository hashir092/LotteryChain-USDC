import { useEffect, useState, useCallback, useMemo } from 'react';
import { JsonRpcProvider } from 'ethers';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useWallet } from '../contexts/WalletContext';
import {
  fetchLotteryState,
  purchaseTickets,
  fetchUserTickets,
  drawRandomWinner,
  DRAW_TIMEOUT_SECONDS,
} from '../services/lotteryService';
import { formatUsdc, formatAddress } from '../config/networks';
import Skeleton from '../components/Skeleton';

const QUICK_QTY = [1, 2, 3, 5, 10];

const TX_STEP = {
  checking: 'Checking your USDC allowance…',
  approving: 'Step 1/2 — approve USDC in MetaMask',
  approve_pending: 'Step 1/2 — approval submitted, waiting for confirmation…',
  approved: 'Approved — now confirm the purchase in MetaMask',
  purchasing: 'Step 2/2 — confirm the purchase in MetaMask',
  purchase_pending: 'Step 2/2 — purchase submitted, waiting for confirmation…',
  success: 'Purchase confirmed ✓',
};

export default function LotteryPage() {
  const {
    isConnected,
    connect,
    account,
    lotteryContract,
    usdcContract,
    usdcBalance,
    usdcDecimals,
    network,
    refreshBalances,
  } = useWallet();

  // Direct RPC provider — used only to watch transaction receipts, so the UI
  // never hangs on MetaMask's provider.
  const readProvider = useMemo(
    () => (network?.rpcUrl ? new JsonRpcProvider(network.rpcUrl) : null),
    [network?.rpcUrl]
  );

  const [state, setState] = useState(null);
  const [stateLoading, setStateLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [customQty, setCustomQty] = useState('');
  const [loading, setLoading] = useState(false);
  const [txStatus, setTxStatus] = useState(null); // checking | approving | approve_pending | approved | purchasing | purchase_pending | success
  const [txHash, setTxHash] = useState(null);
  const [userTickets, setUserTickets] = useState(0n);
  const [showConfirm, setShowConfirm] = useState(false);
  const [buyError, setBuyError] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  const load = useCallback(async () => {
    if (!lotteryContract) return;
    try {
      const s = await fetchLotteryState(lotteryContract);
      setState(s);
      if (account && s) {
        const t = await fetchUserTickets(lotteryContract, s.round, account);
        setUserTickets(t);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setStateLoading(false);
    }
  }, [lotteryContract, account]);

  useEffect(() => {
    load();
    const id = setInterval(load, 12000);
    return () => clearInterval(id);
  }, [load]);

  // 1s ticker for the post-close draw countdown
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  const effectiveQty = customQty ? Math.min(100, Math.max(1, parseInt(customQty, 10) || 1)) : qty;
  const totalCost = state ? state.ticketPrice * BigInt(effectiveQty) : 0n;
  const hasEnoughUsdc = usdcBalance !== null && usdcBalance >= totalCost;
  const canBuy = isConnected && state?.status === 0 && network?.lotteryAddress && hasEnoughUsdc && !loading;

  const handleBuy = async () => {
    if (!canBuy) return;
    setLoading(true);
    setTxStatus('checking');
    setTxHash(null);
    setBuyError(null);
    try {
      await purchaseTickets({
        lotteryContract,
        usdcContract,
        quantity: effectiveQty,
        ticketPrice: state.ticketPrice,
        account,
        waitProvider: readProvider,
        onStatus: (status, hash) => {
          setTxStatus(status);
          if (hash) setTxHash(hash);
        },
      });
      toast.success(`Successfully bought ${effectiveQty} ticket${effectiveQty > 1 ? 's' : ''}!`);
      await refreshBalances();
      await load();
      setShowConfirm(false);
    } catch (err) {
      console.error(err);
      const msg = err?.reason || err?.shortMessage || err?.message || 'Transaction failed';
      let friendly = msg.slice(0, 200);
      if (msg.includes('user rejected') || err?.code === 4001) {
        friendly = 'Transaction rejected in MetaMask.';
        toast.error('Transaction rejected');
      } else if (msg.includes('insufficient')) {
        friendly = 'Insufficient USDC or gas.';
        toast.error('Insufficient USDC or gas');
      } else {
        toast.error(msg.slice(0, 120));
      }
      setBuyError(friendly);
      setTxStatus(null);
    } finally {
      setLoading(false);
    }
  };

  const statusLabel = state ? ['Open', 'Closed', 'Drawn'][state.status] : '—';

  // How long until the owner's manual pick unlocks (random draw is open immediately)
  const manualUnlockAt = state?.status === 1 ? (state.closedAt || 0) + DRAW_TIMEOUT_SECONDS : 0;
  const manualRemaining = manualUnlockAt ? Math.max(0, manualUnlockAt - now) : 0;

  const handleDraw = async () => {
    if (!lotteryContract || drawing) return;
    setDrawing(true);
    try {
      const seed = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1e6));
      await drawRandomWinner(lotteryContract, seed);
      toast.success('Winner drawn from all ticket buyers!');
      await load();
    } catch (err) {
      toast.error(err?.reason || err?.shortMessage || err?.message || 'Draw failed');
    } finally {
      setDrawing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-10">
        <h1 className="section-title mb-2">
          Live <span className="gradient-text">Lottery</span>
        </h1>
        <p className="text-text-secondary">Purchase tickets with USDC. All data is read directly from the smart contract.</p>
      </div>

      {!network?.lotteryAddress && (
        <div className="glass-card border-amber-500/30 p-4 mb-8 text-amber-200 text-sm">
          Contract address not configured for this network. Deploy the contract with Foundry and set{' '}
          <code className="text-accent-cyan">VITE_ANVIL_LOTTERY</code> / <code className="text-accent-cyan">VITE_SEPOLIA_LOTTERY</code> in your frontend <code>.env</code>.
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Stats column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Current Jackpot', value: state ? `${formatUsdc(state.jackpot)} USDC` : '—', accent: true },
              { label: 'Ticket Price', value: state ? `${formatUsdc(state.ticketPrice)} USDC` : '—' },
              { label: 'Round', value: state ? `#${state.round}` : '—' },
              { label: 'Tickets Sold', value: state ? state.ticketsSold.toLocaleString() : '—' },
              { label: 'Status', value: statusLabel },
              { label: 'Total Winners', value: state ? state.winnersCount : '—' },
            ].map((s) => (
              <div key={s.label} className="glass-card p-5">
                <div className="stat-label mb-1">{s.label}</div>
                <div className={`stat-value text-xl ${s.accent ? 'text-accent-cyan' : ''}`}>
                  {state ? s.value : <Skeleton className="h-7 w-24" />}
                </div>
              </div>
            ))}
          </div>

          {state?.status === 1 && (
            <div className="glass-card p-5 border-amber-500/30">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="max-w-lg">
                  <div className="stat-label mb-1">Round #{state.round} closed — drawing winner</div>
                  <p className="text-sm text-text-secondary">
                    A random winner is picked from all{' '}
                    <strong className="text-white">{state.ticketsSold}</strong> ticket(s) sold this
                    round.{' '}
                    {manualRemaining > 0
                      ? `Anyone can trigger the draw now — the owner's manual pick unlocks in ${manualRemaining}s.`
                      : 'The random draw is still open to anyone; the owner can also set a winner manually.'}
                  </p>
                </div>
                <button
                  onClick={handleDraw}
                  disabled={!isConnected || drawing}
                  className="btn-primary"
                >
                  {drawing ? 'Drawing…' : 'Draw Random Winner'}
                </button>
              </div>
              {!isConnected && (
                <p className="text-xs text-text-muted mt-3">
                  Connect a wallet to trigger the draw (gas only, no fee).
                </p>
              )}
            </div>
          )}

          {isConnected && (
            <div className="glass-card p-5">
              <div className="stat-label mb-1">Your tickets this round</div>
              <div className="stat-value text-accent-blue">
                {state ? userTickets.toString() : <Skeleton className="h-7 w-16" />}
              </div>
            </div>
          )}
        </div>

        {/* Purchase panel */}
        <div className="glass-card p-6 h-fit sticky top-24">
          <h2 className="font-display text-xl font-semibold mb-5">Buy Tickets</h2>

          {!isConnected ? (
            <div className="text-center py-6">
              <p className="text-text-secondary text-sm mb-4">Connect your wallet to purchase tickets with USDC.</p>
              <button onClick={connect} className="btn-primary w-full">Connect Wallet</button>
            </div>
          ) : (
            <>
              <div className="mb-4">
                <div className="text-xs text-text-muted mb-2">Quick select</div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_QTY.map((q) => (
                    <button
                      key={q}
                      onClick={() => { setQty(q); setCustomQty(''); }}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        qty === q && !customQty
                          ? 'bg-accent-cyan text-bg-primary'
                          : 'bg-bg-secondary border border-white/10 hover:border-accent-cyan/40'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-5">
                <label className="text-xs text-text-muted mb-1.5 block">Custom quantity (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  placeholder="Or enter amount"
                  className="input-field"
                />
              </div>

              <div className="space-y-2 mb-6 text-sm">
                <div className="flex justify-between">
                  <span className="text-text-secondary">Quantity</span>
                  <span>{effectiveQty}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Unit price</span>
                  {state ? (
                    <span>{formatUsdc(state.ticketPrice)} USDC</span>
                  ) : (
                    <Skeleton className="h-4 w-20" />
                  )}
                </div>
                <div className="flex justify-between font-semibold text-base pt-2 border-t border-white/5">
                  <span>Total</span>
                  {state ? (
                    <span className="text-accent-cyan">{formatUsdc(totalCost)} USDC</span>
                  ) : (
                    <Skeleton className="h-5 w-24" />
                  )}
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">Your USDC balance</span>
                  {usdcBalance === null ? (
                    <Skeleton className="h-3.5 w-20" />
                  ) : (
                    <span className={hasEnoughUsdc ? 'text-text-secondary' : 'text-red-400'}>
                      {formatUsdc(usdcBalance, usdcDecimals)} USDC
                    </span>
                  )}
                </div>
              </div>

              {state?.status !== 0 && (
                <div className="text-amber-300 text-sm mb-4 text-center">Round is not open for purchases.</div>
              )}

              <button
                onClick={() => setShowConfirm(true)}
                disabled={!canBuy}
                className="btn-primary w-full"
              >
                {loading ? 'Processing…' : 'Buy Tickets'}
              </button>

              {txStatus && (
                <div className="mt-4 text-xs text-text-secondary space-y-1">
                  <div>
                    Status:{' '}
                    <span className="text-accent-cyan">
                      {txStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {txHash && (
                    <div className="truncate">
                      Tx: <span className="text-accent-blue">{formatAddress(txHash)}</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Confirmation modal */}
      <AnimatePresence>
        {showConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => !loading && setShowConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card p-6 max-w-md w-full shadow-glow-lg"
            >
              <h3 className="font-display text-xl font-semibold mb-4">Confirm Purchase</h3>
              <p className="text-text-secondary text-sm mb-6">
                You are about to buy <strong className="text-white">{effectiveQty}</strong> ticket
                {effectiveQty > 1 ? 's' : ''} for{' '}
                <strong className="text-accent-cyan">{formatUsdc(totalCost)} USDC</strong>.
                {txStatus === 'approving' || txStatus === 'approve_pending'
                  ? ' First you will approve USDC spending, then the purchase will be submitted.'
                  : ' If allowance is insufficient, MetaMask will first ask you to approve USDC.'}
              </p>

              {txStatus && !buyError && (
                <div className="text-sm mb-4 p-3 rounded-lg bg-accent-cyan/10 text-accent-cyan">
                  {TX_STEP[txStatus] || txStatus}
                </div>
              )}

              {buyError && (
                <div className="text-sm mb-4 p-3 rounded-lg bg-red-500/10 text-red-300 break-words">
                  {buyError}
                </div>
              )}

              {txHash && (
                <a
                  href={`${network?.explorer || 'https://sepolia.etherscan.io'}/tx/${txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-xs text-accent-blue hover:underline mb-4 truncate"
                >
                  View transaction on explorer →
                </a>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="btn-secondary flex-1"
                >
                  {loading ? 'Hide' : 'Cancel'}
                </button>
                <button
                  onClick={handleBuy}
                  disabled={loading}
                  className="btn-primary flex-1"
                >
                  {loading ? 'Waiting…' : buyError ? 'Try Again' : 'Confirm'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

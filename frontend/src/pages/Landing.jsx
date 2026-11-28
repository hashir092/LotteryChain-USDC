import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { useWallet } from '../contexts/WalletContext';
import { fetchLotteryState } from '../services/lotteryService';
import { formatUsdc } from '../config/networks';

function Countdown({ endTime }) {
  const [left, setLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });

  useEffect(() => {
    if (!endTime) return;
    const tick = () => {
      const now = Math.floor(Date.now() / 1000);
      const diff = Math.max(0, endTime - now);
      setLeft({
        d: Math.floor(diff / 86400),
        h: Math.floor((diff % 86400) / 3600),
        m: Math.floor((diff % 3600) / 60),
        s: diff % 60,
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endTime]);

  const units = [
    { label: 'Days', value: left.d },
    { label: 'Hours', value: left.h },
    { label: 'Min', value: left.m },
    { label: 'Sec', value: left.s },
  ];

  return (
    <div className="flex gap-3 md:gap-4">
      {units.map((u) => (
        <div key={u.label} className="glass-card px-3 py-2 md:px-4 md:py-3 text-center min-w-[64px]">
          <div className="font-display text-xl md:text-2xl font-bold text-accent-cyan">
            {String(u.value).padStart(2, '0')}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-text-muted">{u.label}</div>
        </div>
      ))}
    </div>
  );
}

function FloatingBall({ delay = 0, size = 40, x = '10%', y = '20%' }) {
  return (
    <motion.div
      className="absolute rounded-full opacity-20 pointer-events-none"
      style={{
        width: size,
        height: size,
        left: x,
        top: y,
        background: 'radial-gradient(circle at 30% 30%, #22D3EE, #6366F1)',
        boxShadow: '0 0 30px rgba(34, 211, 238, 0.4)',
      }}
      animate={{
        y: [0, -20, 0],
        x: [0, 10, 0],
        rotate: [0, 180, 360],
      }}
      transition={{
        duration: 8 + delay,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      }}
    />
  );
}

export default function Landing() {
  const { lotteryContract, isConnected, connect } = useWallet();
  const [state, setState] = useState(null);
  const heroRef = useRef(null);

  useEffect(() => {
    if (!lotteryContract) return;
    fetchLotteryState(lotteryContract).then(setState).catch(console.error);
    const id = setInterval(() => {
      fetchLotteryState(lotteryContract).then(setState).catch(() => {});
    }, 15000);
    return () => clearInterval(id);
  }, [lotteryContract]);

  useEffect(() => {
    if (!heroRef.current) return;
    gsap.fromTo(
      heroRef.current.querySelectorAll('.hero-anim'),
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' }
    );
  }, []);

  const statusLabel = state
    ? ['Open', 'Closed', 'Drawn'][state.status] || '—'
    : '—';

  return (
    <div className="relative overflow-hidden">
      {/* Ambient background */}
      <div className="absolute inset-0 bg-hero-glow pointer-events-none" />
      <div className="ambient-glow" style={{ top: '-10%', left: '20%' }} />
      <div className="ambient-glow" style={{ top: '40%', right: '-10%', background: 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)' }} />

      <FloatingBall delay={0} size={48} x="8%" y="15%" />
      <FloatingBall delay={1.5} size={32} x="85%" y="25%" />
      <FloatingBall delay={3} size={56} x="75%" y="60%" />
      <FloatingBall delay={2} size={24} x="15%" y="70%" />

      {/* Hero */}
      <section ref={heroRef} className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 md:pt-24 pb-20">
        <div className="text-center max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="hero-anim inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent-cyan/10 border border-accent-cyan/20 text-accent-cyan text-xs font-medium mb-6"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan animate-pulse" />
            Live on Blockchain · USDC Payments
          </motion.div>

          <h1 className="hero-anim font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1] mb-6">
            YOUR LUCK.<br />
            YOUR BLOCKCHAIN.<br />
            <span className="gradient-text">YOUR WIN.</span>
          </h1>

          <p className="hero-anim text-text-secondary text-lg md:text-xl max-w-2xl mx-auto mb-10">
            Premium on-chain lottery powered by USDC. Transparent, verifiable, and fully decentralized.
          </p>

          <div className="hero-anim flex flex-col sm:flex-row items-center justify-center gap-4 mb-14">
            <Link to="/lottery" className="btn-primary text-base px-8 py-3.5">
              Buy Tickets
            </Link>
            {!isConnected && (
              <button onClick={connect} className="btn-secondary text-base px-8 py-3.5">
                Connect Wallet
              </button>
            )}
          </div>

          {/* Live stats strip */}
          <div className="hero-anim grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            <div className="glass-card p-4">
              <div className="stat-label mb-1">Jackpot</div>
              <div className="stat-value text-accent-cyan">
                {state ? `${formatUsdc(state.jackpot)} USDC` : '—'}
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="stat-label mb-1">Round</div>
              <div className="stat-value">#{state?.round || '—'}</div>
            </div>
            <div className="glass-card p-4">
              <div className="stat-label mb-1">Ticket Price</div>
              <div className="stat-value">
                {state ? `${formatUsdc(state.ticketPrice)}` : '—'}
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="stat-label mb-1">Status</div>
              <div className={`stat-value ${state?.status === 0 ? 'text-accent-cyan' : ''}`}>
                {statusLabel}
              </div>
            </div>
          </div>

          {state?.endTime > 0 && state.status === 0 && (
            <div className="hero-anim mt-10 flex flex-col items-center gap-3">
              <span className="text-sm text-text-secondary">Round ends in</span>
              <Countdown endTime={state.endTime} />
            </div>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="section-title text-center mb-12">
          Why <span className="gradient-text">LotteryChain</span>
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              title: 'USDC Payments',
              desc: 'Tickets priced and paid in real USDC. No volatile ETH pricing.',
              icon: '💵',
            },
            {
              title: 'On-Chain Transparency',
              desc: 'Every ticket, jackpot and winner is recorded on the blockchain and fully verifiable.',
              icon: '🔗',
            },
            {
              title: 'Secure Draws',
              desc: 'Owner-seeded randomness with reentrancy protection and SafeERC20 transfers.',
              icon: '🛡️',
            },
          ].map((f) => (
            <div key={f.title} className="glass-card-hover p-6">
              <div className="text-3xl mb-4">{f.icon}</div>
              <h3 className="font-display text-xl font-semibold mb-2">{f.title}</h3>
              <p className="text-text-secondary text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useWallet } from '../contexts/WalletContext';
import { formatAddress, formatUsdc, formatEth } from '../config/networks';

const links = [
  { to: '/', label: 'Home' },
  { to: '/lottery', label: 'Lottery' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/winners', label: 'Winners' },
  { to: '/account', label: 'My Account' },
];

export default function Navbar() {
  const { account, isConnected, isOwner, connect, disconnect, connecting, usdcBalance, ethBalance, usdcDecimals, network, switchNetwork } = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);

  // Admin link only appears for the owner wallet (holder of the deploy key).
  const navLinks = isOwner ? [...links, { to: '/admin', label: 'Admin' }] : links;

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-bg-primary/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-18">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-cyan to-accent-blue flex items-center justify-center shadow-glow">
              <span className="font-display font-bold text-bg-primary text-lg">L</span>
            </div>
            <span className="font-display font-bold text-xl tracking-tight group-hover:text-accent-cyan transition-colors">
              LotteryChain
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-accent-cyan bg-accent-cyan/10'
                      : 'text-text-secondary hover:text-white hover:bg-white/5'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          {/* Wallet area */}
          <div className="flex items-center gap-3">
            {isConnected ? (
              <div className="relative">
                <button
                  onClick={() => setWalletOpen(!walletOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-bg-card border border-white/10 hover:border-accent-cyan/40 transition-all"
                >
                  <div className="w-2 h-2 rounded-full bg-accent-cyan animate-pulse" />
                  <span className="text-sm font-medium">{formatAddress(account)}</span>
                </button>

                <AnimatePresence>
                  {walletOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="absolute right-0 mt-2 w-72 glass-card p-4 shadow-glow-lg z-50"
                    >
                      <div className="text-xs text-text-muted mb-1">Network</div>
                      <div className="text-sm font-medium mb-3">{network?.name || 'Unknown'}</div>

                      <div className="space-y-2 mb-4">
                        <div className="flex justify-between text-sm">
                          <span className="text-text-secondary">USDC</span>
                          <span className="font-medium">{formatUsdc(usdcBalance, usdcDecimals)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-text-secondary">ETH (gas)</span>
                          <span className="font-medium">{formatEth(ethBalance)}</span>
                        </div>
                      </div>

                      <div className="flex gap-2 mb-3">
                        <button
                          onClick={() => switchNetwork('anvil')}
                          className="flex-1 text-xs py-2 rounded-lg bg-bg-secondary border border-white/10 hover:border-accent-cyan/30"
                        >
                          Anvil
                        </button>
                        <button
                          onClick={() => switchNetwork('sepolia')}
                          className="flex-1 text-xs py-2 rounded-lg bg-bg-secondary border border-white/10 hover:border-accent-cyan/30"
                        >
                          Sepolia
                        </button>
                      </div>

                      <button
                        onClick={() => { disconnect(); setWalletOpen(false); }}
                        className="w-full py-2 text-sm text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                      >
                        Disconnect
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                onClick={connect}
                disabled={connecting}
                className="btn-primary text-sm"
              >
                {connecting ? 'Connecting…' : 'Connect Wallet'}
              </button>
            )}

            {/* Mobile menu toggle */}
            <button
              className="md:hidden p-2 text-text-secondary hover:text-white"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile nav */}
        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden overflow-hidden border-t border-white/5"
            >
              <div className="py-3 space-y-1">
                {navLinks.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.to === '/'}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `block px-4 py-2.5 rounded-lg text-sm font-medium ${
                        isActive ? 'text-accent-cyan bg-accent-cyan/10' : 'text-text-secondary'
                      }`
                    }
                  >
                    {l.label}
                  </NavLink>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

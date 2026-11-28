import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-white/5 bg-bg-secondary/50 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent-cyan to-accent-blue flex items-center justify-center">
              <span className="font-display font-bold text-bg-primary">L</span>
            </div>
            <span className="font-display font-semibold">LotteryChain</span>
          </div>

          <div className="flex gap-6 text-sm text-text-secondary">
            <Link to="/lottery" className="hover:text-accent-cyan transition-colors">Lottery</Link>
            <Link to="/how-it-works" className="hover:text-accent-cyan transition-colors">How It Works</Link>
            <Link to="/winners" className="hover:text-accent-cyan transition-colors">Winners</Link>
            <Link to="/account" className="hover:text-accent-cyan transition-colors">Account</Link>
          </div>

          <p className="text-xs text-text-muted">
            Built with Foundry · USDC · Ethereum
          </p>
        </div>
      </div>
    </footer>
  );
}

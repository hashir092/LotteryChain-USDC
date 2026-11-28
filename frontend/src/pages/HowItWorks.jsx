const steps = [
  {
    num: '01',
    title: 'Connect Wallet',
    desc: 'Connect MetaMask to Anvil (local) or Sepolia. The app never asks for your seed phrase or private key.',
  },
  {
    num: '02',
    title: 'Get USDC',
    desc: 'On Anvil, MockUSDC is minted to the deployer. On Sepolia, obtain Circle testnet USDC from a faucet.',
  },
  {
    num: '03',
    title: 'Approve & Buy',
    desc: 'Select ticket quantity. If needed, approve the lottery contract to spend your USDC, then confirm the purchase transaction.',
  },
  {
    num: '04',
    title: 'Wait for Draw',
    desc: 'When the round closes, anyone can trigger the random draw — it picks among everyone who bought a ticket, and runs within a minute. If nobody triggers it within 1 minute, the owner can name a buyer as the winner manually.',
  },
  {
    num: '05',
    title: 'Claim Prize',
    desc: 'If you win, call claimPrize from your account. USDC is transferred directly to your wallet.',
  },
];

export default function HowItWorks() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <h1 className="section-title text-center mb-4">
        How <span className="gradient-text">It Works</span>
      </h1>
      <p className="text-text-secondary text-center max-w-2xl mx-auto mb-16">
        A transparent, on-chain lottery. Every step is verifiable on the blockchain.
      </p>

      <div className="space-y-8">
        {steps.map((s, i) => (
          <div key={s.num} className="flex gap-6 items-start">
            <div className="flex-shrink-0 w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-cyan/20 to-accent-blue/20 border border-accent-cyan/30 flex items-center justify-center">
              <span className="font-display font-bold text-accent-cyan">{s.num}</span>
            </div>
            <div className="glass-card flex-1 p-5">
              <h3 className="font-display text-lg font-semibold mb-1">{s.title}</h3>
              <p className="text-text-secondary text-sm leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-16 glass-card p-6 border-accent-purple/20">
        <h3 className="font-display text-lg font-semibold mb-2 text-accent-purple">Security notes</h3>
        <ul className="text-sm text-text-secondary space-y-2 list-disc list-inside">
          <li>Payments use SafeERC20 transferFrom — the contract never holds native ETH for tickets.</li>
          <li>ReentrancyGuard protects buyTickets, drawWinner and claimPrize.</li>
          <li>Admin functions are restricted by Ownable. Frontend checks are not security.</li>
          <li>Randomness combines an owner-provided seed with block.prevrandao. For mainnet, integrate Chainlink VRF.</li>
        </ul>
      </div>
    </div>
  );
}

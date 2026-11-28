// Network configuration for LotteryChain
// Update contract addresses after deployment

export const NETWORKS = {
  anvil: {
    chainId: 31337,
    name: 'Anvil Local',
    rpcUrl: 'http://127.0.0.1:8546',
    explorer: null,
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    // Filled after local deployment
    lotteryAddress: import.meta.env.VITE_ANVIL_LOTTERY || '',
    usdcAddress: import.meta.env.VITE_ANVIL_USDC || '',
  },
  sepolia: {
    chainId: 11155111,
    name: 'Sepolia',
    rpcUrl: import.meta.env.VITE_SEPOLIA_RPC_URL || 'https://rpc.sepolia.org',
    explorer: 'https://sepolia.etherscan.io',
    nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
    // Official Circle USDC on Sepolia
    usdcAddress: import.meta.env.VITE_SEPOLIA_USDC || '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    lotteryAddress: import.meta.env.VITE_SEPOLIA_LOTTERY || '',
  },
};

export const DEFAULT_NETWORK = 'sepolia';

export function getNetworkByChainId(chainId) {
  return Object.values(NETWORKS).find((n) => n.chainId === Number(chainId)) || null;
}

export function formatAddress(addr) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatUsdc(raw, decimals = 6) {
  if (raw === null || raw === undefined) return '—';
  const n = Number(raw) / 10 ** decimals;
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatEth(raw) {
  if (raw === null || raw === undefined) return '—';
  const n = Number(raw) / 1e18;
  return n.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

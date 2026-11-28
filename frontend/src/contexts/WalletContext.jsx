import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { BrowserProvider, Contract, formatUnits } from 'ethers';
import { NETWORKS, getNetworkByChainId, formatAddress } from '../config/networks';
import lotteryAbi from '../abi/Lottery.json';
import erc20Abi from '../abi/erc20.json';
import toast from 'react-hot-toast';

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [ethBalance, setEthBalance] = useState(null);
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [usdcDecimals, setUsdcDecimals] = useState(6);
  const [connecting, setConnecting] = useState(false);
  const [lotteryContract, setLotteryContract] = useState(null);
  const [usdcContract, setUsdcContract] = useState(null);
  const [network, setNetwork] = useState(null);
  const [owner, setOwner] = useState(null);

  const clearState = useCallback(() => {
    setAccount(null);
    setChainId(null);
    setProvider(null);
    setSigner(null);
    setEthBalance(null);
    setUsdcBalance(null);
    setLotteryContract(null);
    setUsdcContract(null);
    setNetwork(null);
    setOwner(null);
  }, []);

  const refreshBalances = useCallback(async (prov, addr, usdcAddr) => {
    if (!prov || !addr) return;
    try {
      const ethBal = await prov.getBalance(addr);
      setEthBalance(ethBal);
      if (usdcAddr) {
        const usdc = new Contract(usdcAddr, erc20Abi, prov);
        const [bal, dec] = await Promise.all([usdc.balanceOf(addr), usdc.decimals()]);
        setUsdcBalance(bal);
        setUsdcDecimals(Number(dec));
      }
    } catch (e) {
      console.error('Balance refresh failed', e);
    }
  }, []);

  const setupContracts = useCallback(async (prov, sign, net) => {
    if (!net?.lotteryAddress || !net?.usdcAddress) {
      setLotteryContract(null);
      setUsdcContract(null);
      return;
    }
    const lottery = new Contract(net.lotteryAddress, lotteryAbi, sign || prov);
    const usdc = new Contract(net.usdcAddress, erc20Abi, sign || prov);
    setLotteryContract(lottery);
    setUsdcContract(usdc);
    try {
      // The wallet that deployed the contract is the admin (owner).
      setOwner(await lottery.owner());
    } catch (e) {
      console.error('Owner read failed', e);
      setOwner(null);
    }
  }, []);

  const handleAccountsChanged = useCallback(async (accounts) => {
    if (!accounts || accounts.length === 0) {
      clearState();
      toast('Wallet disconnected');
      return;
    }
    const addr = accounts[0];
    setAccount(addr);
    if (window.ethereum) {
      const prov = new BrowserProvider(window.ethereum);
      const sign = await prov.getSigner();
      setProvider(prov);
      setSigner(sign);
      const net = getNetworkByChainId(Number((await prov.getNetwork()).chainId));
      if (net) {
        setNetwork(net);
        await setupContracts(prov, sign, net);
        await refreshBalances(prov, addr, net.usdcAddress);
      }
    }
  }, [clearState, setupContracts, refreshBalances]);

  const handleChainChanged = useCallback(() => {
    // Force re-init on chain change
    window.location.reload();
  }, []);

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      toast.error('MetaMask not detected. Please install MetaMask.');
      return;
    }
    setConnecting(true);
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (!accounts?.length) {
        toast.error('No accounts returned');
        return;
      }
      const prov = new BrowserProvider(window.ethereum);
      const networkInfo = await prov.getNetwork();
      const cid = Number(networkInfo.chainId);
      setChainId(cid);
      const net = getNetworkByChainId(cid);
      if (!net) {
        toast.error(`Unsupported network (chainId ${cid}). Switch to Anvil (31337) or Sepolia (11155111).`);
        setConnecting(false);
        return;
      }
      setNetwork(net);
      const sign = await prov.getSigner();
      const addr = accounts[0];
      setAccount(addr);
      setProvider(prov);
      setSigner(sign);
      await setupContracts(prov, sign, net);
      await refreshBalances(prov, addr, net.usdcAddress);
      toast.success(`Connected: ${formatAddress(addr)}`);
    } catch (err) {
      console.error(err);
      if (err.code === 4001) {
        toast.error('Connection rejected');
      } else {
        toast.error(err.message || 'Connection failed');
      }
    } finally {
      setConnecting(false);
    }
  }, [setupContracts, refreshBalances]);

  const switchNetwork = useCallback(async (targetKey) => {
    const target = NETWORKS[targetKey];
    if (!target || !window.ethereum) return;
    const hexId = '0x' + target.chainId.toString(16);
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: hexId }],
      });
    } catch (err) {
      if (err.code === 4902) {
        // Add the chain
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: hexId,
              chainName: target.name,
              rpcUrls: [target.rpcUrl],
              nativeCurrency: target.nativeCurrency,
              blockExplorerUrls: target.explorer ? [target.explorer] : [],
            }],
          });
        } catch (addErr) {
          toast.error('Failed to add network');
        }
      } else if (err.code !== 4001) {
        toast.error('Failed to switch network');
      }
    }
  }, []);

  const disconnect = useCallback(() => {
    clearState();
    toast('Disconnected');
  }, [clearState]);

  // Listen for MetaMask events
  useEffect(() => {
    if (!window.ethereum) return;
    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);
    return () => {
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener('chainChanged', handleChainChanged);
    };
  }, [handleAccountsChanged, handleChainChanged]);

  // Auto-reconnect if previously connected
  useEffect(() => {
    if (!window.ethereum) return;
    (async () => {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts?.length) {
          await handleAccountsChanged(accounts);
        }
      } catch (_) {}
    })();
  }, [handleAccountsChanged]);

  const value = {
    account,
    chainId,
    provider,
    signer,
    ethBalance,
    usdcBalance,
    usdcDecimals,
    connecting,
    lotteryContract,
    usdcContract,
    network,
    owner,
    isOwner: !!owner && !!account && owner.toLowerCase() === account.toLowerCase(),
    isConnected: !!account,
    connect,
    disconnect,
    switchNetwork,
    refreshBalances: () => refreshBalances(provider, account, network?.usdcAddress),
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}

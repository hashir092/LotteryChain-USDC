# LotteryChain — Premium Web3 Lottery DApp

Complete USDC-based on-chain lottery built with **Foundry** (Solidity) and **React + Vite + ethers.js**.

**Visual identity:** Dark futuristic Web3 — Electric Cyan `#22D3EE`, Neon Blue `#6366F1`, Purple `#A78BFA`.  
**No gold / yellow / orange theme.**

---

## Project Structure

```
LotteryChain/
├── contracts/                 # Foundry project
│   ├── src/
│   │   ├── Lottery.sol        # Main lottery (USDC payments)
│   │   ├── MockUSDC.sol       # Local Anvil testing ONLY
│   │   ├── interfaces/IERC20.sol
│   │   └── utils/             # Ownable, ReentrancyGuard, SafeERC20
│   ├── script/Deploy.s.sol
│   ├── test/Lottery.t.sol     # 12 passing tests
│   ├── deployments/           # latest.json written after deploy
│   └── foundry.toml
├── frontend/                  # React + Vite + ethers v6
│   ├── src/
│   │   ├── components/        # Navbar, Footer
│   │   ├── contexts/WalletContext.jsx
│   │   ├── pages/             # Landing, Lottery, Account, Winners, Admin, HowItWorks
│   │   ├── services/lotteryService.js
│   │   ├── abi/               # Lottery + ERC-20 ABIs
│   │   ├── config/networks.js
│   │   └── styles/index.css
│   └── package.json
├── .env.example
└── README.md
```

---

## Smart Contract Highlights

| Feature | Implementation |
|---------|----------------|
| Payment | Real ERC-20 USDC (`safeTransferFrom`) |
| Decimals | Read from token contract (MockUSDC / Circle = 6) |
| Rounds | `startRound` → Open → `closeRound` → `drawWinner` → `claimPrize` |
| Access | `Ownable` (Solidity-level, not frontend) |
| Safety | `ReentrancyGuard`, `SafeERC20`, quantity limits |
| Events | Full surface for indexing (`TicketsPurchased`, `WinnerDrawn`, …) |
| Randomness | Owner-supplied high-entropy seed + `block.prevrandao` (demo-grade). **Use Chainlink VRF for mainnet.** |

### Tests (all green)

```bash
cd contracts
forge test -vv
# 12 passed
```

---

## 1. Local Anvil Deployment (recommended first)

```bash
# Terminal 1 — start local chain on port 8546
anvil --host 0.0.0.0 --port 8546

# Terminal 2 — deploy
cd contracts
export PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
# (Anvil default account #0)

forge script script/Deploy.s.sol:Deploy \
  --rpc-url http://127.0.0.1:8546 \
  --broadcast \
  -vvvv
```

After success you will see:

- MockUSDC address  
- Lottery address  
- First round automatically started  

Addresses are also written to `contracts/deployments/latest.json`.

Copy them into the frontend:

```bash
# frontend/.env
VITE_ANVIL_LOTTERY=0x...   # from deployment output
VITE_ANVIL_USDC=0x...
```

### MetaMask + Anvil

1. Add network: Chain ID `31337`, RPC `http://127.0.0.1:8546`
2. Import Anvil account #0 (the private key above) or any other Anvil key
3. The Deploy script mints 100 000 MockUSDC to the deployer — transfer some to your test account if needed:

```bash
cast send <MOCK_USDC> "mint(address,uint256)" <YOUR_ADDRESS> 10000000000 \
  --rpc-url http://127.0.0.1:8546 --private-key $PRIVATE_KEY
```

---

## 2. Sepolia Deployment

```bash
cd contracts
cp ../.env.example .env
# Edit .env:
#   PRIVATE_KEY=your_funded_sepolia_key
#   SEPOLIA_RPC_URL=https://rpc.sepolia.org   (or Alchemy/Infura)
#   ETHERSCAN_API_KEY=...
#   USDC_ADDRESS=0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238   # Circle official

source .env

forge script script/Deploy.s.sol:Deploy \
  --rpc-url $SEPOLIA_RPC_URL \
  --broadcast \
  --verify \
  -vvvv
```

**Official Circle USDC on Sepolia**  
`0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`  
Verify at: https://developers.circle.com/stablecoins/docs/usdc-on-test-networks

You need real Sepolia USDC (Circle faucet / bridge) and Sepolia ETH for gas.

Then set in `frontend/.env`:

```
VITE_SEPOLIA_LOTTERY=0x...
VITE_SEPOLIA_USDC=0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238
VITE_SEPOLIA_RPC_URL=https://rpc.sepolia.org
```

---

## Frontend

```bash
cd frontend
npm install
# create .env with the addresses from above
npm run dev
```

Open http://localhost:5173

### Implemented UI / UX

- Premium dark glassmorphism design (cyan / blue / purple)
- Animated hero with live jackpot, countdown, floating balls
- Real MetaMask connect / disconnect / account & chain change handling
- Network switch + add for Anvil (31337) and Sepolia (11155111)
- Live USDC + ETH balances
- Ticket purchase with **two-stage flow** (Approve → Buy) and status tracking
- Transaction hash + confirmation before success toast
- Dashboard, My Account, Winners (on-chain only), Admin (owner-gated)
- No simulated transactions or fake winners

---

## Purchase Flow (exact sequence)

1. User connects MetaMask  
2. App detects network & loads contracts  
3. Reads USDC balance + allowance  
4. User selects quantity → total cost calculated with real decimals  
5. If allowance < cost → `approve` transaction → wait for confirmation  
6. `buyTickets(quantity)` → wait for confirmation  
7. UI refreshes jackpot, tickets, balances from chain  

Never shows success before the receipt.

---

## Admin Operations (owner only)

- Start new round (custom duration)
- Close entries
- Draw winner (supply a high-entropy seed)
- Update ticket price
- All gated by Solidity `onlyOwner`

---

## Security Notes

- Private keys never appear in frontend code or env vars served to the browser
- No seed-phrase requests
- Admin actions protected on-chain
- ReentrancyGuard + SafeERC20
- For production mainnet: replace the seed-based draw with **Chainlink VRF**

---

## Quick Start Checklist

1. `cd contracts && forge build && forge test`  
2. Start Anvil: `anvil --host 0.0.0.0 --port 8546`  
3. Deploy: `forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8546 --broadcast`  
4. Copy addresses → `frontend/.env`  
5. `cd frontend && npm install && npm run dev`  
6. Connect MetaMask to Anvil, import a funded account, buy tickets with MockUSDC  

---

Built as a complete, production-style Web3 lottery foundation.  
Deploy the contracts yourself with Foundry (exactly like Remix) and point the frontend at the deployed addresses.

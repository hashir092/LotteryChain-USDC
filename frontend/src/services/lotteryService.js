import { parseUnits, formatUnits } from 'ethers';

/**
 * Read full lottery state from contract
 */
// Seconds after closing before the owner may name a winner manually.
export const DRAW_TIMEOUT_SECONDS = 60;

export async function fetchLotteryState(lotteryContract) {
  if (!lotteryContract) return null;
  const [
    round,
    status,
    price,
    ticketsSold,
    currentJackpot,
    endTime,
    winnersCount,
  ] = await lotteryContract.getLotteryState();

  let closedAt = 0;
  try {
    closedAt = Number(await lotteryContract.closedAt());
  } catch {
    closedAt = 0;
  }

  return {
    round: Number(round),
    status: Number(status), // 0=Open, 1=Closed, 2=Drawn
    ticketPrice: price,
    ticketsSold: Number(ticketsSold),
    jackpot: currentJackpot,
    endTime: Number(endTime),
    closedAt,
    winnersCount: Number(winnersCount),
  };
}

export async function fetchUserTickets(lotteryContract, round, user) {
  if (!lotteryContract || !user) return 0n;
  return await lotteryContract.getUserTickets(round, user);
}

export async function fetchRoundInfo(lotteryContract, round) {
  if (!lotteryContract) return null;
  const [status, ticketsSold, jackpot, winner, prize, claimed, endTime] =
    await lotteryContract.getRoundInfo(round);
  return {
    status: Number(status),
    ticketsSold: Number(ticketsSold),
    jackpot,
    winner,
    prize,
    claimed,
    endTime: Number(endTime),
  };
}

export async function getAllowance(usdcContract, owner, spender) {
  return await usdcContract.allowance(owner, spender);
}

// Never let a pending wallet/receipt wait hang the UI forever.
function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Full purchase flow: approve if needed, then buyTickets
 */
export async function purchaseTickets({
  lotteryContract,
  usdcContract,
  quantity,
  ticketPrice,
  account,
  waitProvider,
  onStatus,
}) {
  if (!lotteryContract || !usdcContract) throw new Error('Contracts not ready');
  if (quantity < 1 || quantity > 100) throw new Error('Invalid quantity');

  const cost = ticketPrice * BigInt(quantity);
  onStatus?.('checking');

  // Check allowance
  const lotteryAddress = await lotteryContract.getAddress();
  const waitForReceipt = async (tx, label) => {
    const timeoutMs = 240000;
    if (waitProvider) {
      // Wait on our own JSON-RPC provider — MetaMask's provider can stop
      // reporting receipts, which used to leave the modal stuck forever.
      return await withTimeout(
        waitProvider.waitForTransaction(tx.hash, 1, timeoutMs),
        timeoutMs + 15000,
        `${label} was sent (${tx.hash}) but the RPC did not confirm it. Check the explorer before retrying.`
      );
    }
    return await withTimeout(
      tx.wait(),
      timeoutMs,
      `${label} was sent (${tx.hash}) but was not confirmed yet. Check the explorer before retrying.`
    );
  };

  const allowance = await usdcContract.allowance(account, lotteryAddress);
  if (allowance < cost) {
    onStatus?.('approving');
    const approveTx = await withTimeout(
      usdcContract.approve(lotteryAddress, cost),
      180000,
      'Approval request timed out. Open MetaMask, reject any stuck request, then retry.'
    );
    onStatus?.('approve_pending', approveTx.hash);
    await waitForReceipt(approveTx, 'Approval');
    onStatus?.('approved');
  }

  onStatus?.('purchasing');
  const buyTx = await withTimeout(
    lotteryContract.buyTickets(quantity),
    180000,
    'Purchase request timed out. Open MetaMask, reject any stuck request, then retry.'
  );
  onStatus?.('purchase_pending', buyTx.hash);
  const receipt = await waitForReceipt(buyTx, 'Purchase');
  onStatus?.('success', buyTx.hash, receipt);
  return { hash: buyTx.hash, receipt };
}

export async function claimPrize(lotteryContract, round) {
  const tx = await lotteryContract.claimPrize(round);
  await tx.wait();
  return tx.hash;
}

// Admin helpers
export async function adminStartRound(lotteryContract, durationSeconds = 0) {
  const tx = await lotteryContract.startRound(durationSeconds);
  await tx.wait();
  return tx.hash;
}

export async function adminCloseRound(lotteryContract) {
  const tx = await lotteryContract.closeRound();
  await tx.wait();
  return tx.hash;
}

export async function adminDrawWinner(lotteryContract, seed) {
  const tx = await lotteryContract.drawWinner(seed);
  await tx.wait();
  return tx.hash;
}

/** Permissionless random draw — any wallet can call it once a round closes. */
export async function drawRandomWinner(lotteryContract, seed) {
  const tx = await lotteryContract.drawWinner(seed);
  await tx.wait();
  return tx.hash;
}

/** Owner fallback: name a specific buyer as the winner (only after 1 minute). */
export async function adminDrawWinnerFor(lotteryContract, winnerAddress) {
  const tx = await lotteryContract.drawWinnerFor(winnerAddress);
  await tx.wait();
  return tx.hash;
}

export async function adminSetTicketPrice(lotteryContract, newPriceRaw) {
  const tx = await lotteryContract.setTicketPrice(newPriceRaw);
  await tx.wait();
  return tx.hash;
}

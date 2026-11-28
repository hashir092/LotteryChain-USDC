#!/usr/bin/env bash
# Auto-draw keeper.
#
# Watches the lottery and, the moment a round is closed, sends the random
# drawWinner() transaction (permissionless on-chain). Leave it running and the
# winner is picked within seconds of closing — no manual action needed.
# If it is NOT running, the owner can still set a winner manually 1 minute
# after closing, from the Admin page.
#
# Usage:  ./scripts/auto-draw.sh
# Env:    SEpolia RPC + PRIVATE_KEY are read from contracts/.env
set -u
export PATH="$HOME/.foundry/bin:$PATH"

cd "$(dirname "$0")/.." || exit 1
set -a
# shellcheck disable=SC1091
. ./contracts/.env
set +a

LOTTERY=$(grep -o '"lottery": "[^"]*"' contracts/deployments/latest.json 2>/dev/null | sed 's/.*: "//; s/"$//')
if [ -z "${LOTTERY:-}" ]; then
  echo "No lottery address found in contracts/deployments/latest.json"
  exit 1
fi

echo "Keeper watching lottery $LOTTERY on $SEPOLIA_RPC_URL"
echo "Press Ctrl+C to stop."

while true; do
  STATUS=$(cast call "$LOTTERY" \
    "getLotteryState()(uint256,uint8,uint256,uint256,uint256,uint256,uint256)" \
    --rpc-url "$SEPOLIA_RPC_URL" | sed -n '2p')

  if [ "$STATUS" = "1" ]; then
    SEED=$(( $(date +%s) * 1000 + RANDOM ))
    echo "[$(date +%H:%M:%S)] round closed → sending random draw (seed $SEED)"
    if cast send "$LOTTERY" "drawWinner(uint256)" "$SEED" \
        --private-key "$PRIVATE_KEY" --rpc-url "$SEPOLIA_RPC_URL" >/dev/null 2>&1; then
      echo "[$(date +%H:%M:%S)] draw sent ✓"
    else
      echo "[$(date +%H:%M:%S)] draw failed (already drawn or not closed yet)"
    fi
  fi

  sleep 15
done

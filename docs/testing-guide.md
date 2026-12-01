# Testing guide

A step-by-step script for testing Tripwire on the hosted site, from the command line, and for recording the demo video.
Every step says what to do and what you should see.
If what you see differs, note the step number and the order id.

Hosted site: https://tripwire-kohl.vercel.app (dashboard at `/app`).

## 0. Before you start

### Top up the reactive reserve

Every order costs about 0.07 lREACT in reactions on Lasna, paid from the reactive contract's prepaid reserve.
If the reserve reaches zero, orders stop firing.
Check it in the dashboard's bottom status bar (`reactive reserve`), and top it up from the deployer wallet:

```bash
cast send 0x8888888888888888888888888888888888888888 "depositTo(address)" 0xd316a363B1AD478341Ba454Ef909703732aE31AE --value 1.5ether --rpc-url https://lasna-rpc.rnk.dev/ --account tripwire-deployer
```

1.5 lREACT covers about 20 orders.
To get more lREACT, send Sepolia ETH to the Reactive faucet `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434` (100 lREACT per 1 ETH, never more than 5 ETH at once).

### Prepare a wallet

1. Use MetaMask (or any browser wallet) with a testnet-only account.
2. Add the network if the site does not add it for you:
   - Network name: Unichain Sepolia
   - Chain ID: `1301`
   - RPC: `https://sepolia.unichain.org`
   - Currency: ETH
   - Explorer: `https://sepolia.uniscan.xyz`
3. Put a little Unichain Sepolia ETH in it for gas (0.001 ETH is plenty) from https://faucet.quicknode.com/unichain/sepolia or by bridging Sepolia ETH at https://superbridge.app/unichain-sepolia.

## 1. Landing page

| Step | Do | Expect |
| --- | --- | --- |
| 1.1 | Open https://tripwire-kohl.vercel.app | Headline "Stop-losses that fire in two blocks." and a live price card on the right saying "Live on Unichain Sepolia" |
| 1.2 | Look at the price card | A price near 1.0, a price trace, and green fill dots with at most a few "#N filled" labels (no pile-up) |
| 1.3 | Click "See a real loop" | Scrolls to "One swap. Three transactions. Two blocks." with three steps, each with a block number and a transaction link |
| 1.4 | Click each of the three transaction links | Uniscan opens for steps 1 and 3, Lasna Reactscan for step 2, each showing a successful transaction |
| 1.5 | Scroll to the proof section | "2 blocks" median, "2 blocks" p95, and the number of loops measured (60 or more) |
| 1.6 | Click "Open app" | The dashboard opens at `/app` |

## 2. Connect a wallet

| Step | Do | Expect |
| --- | --- | --- |
| 2.1 | Click "Connect wallet" (top right) | A dialog listing your browser wallet by name and icon, plus "Phone wallet" |
| 2.2 | Pick your browser wallet and approve | The dialog closes and the top right shows your shortened address with a green dot |
| 2.3 | Look at "Your wallet" at the top of the right column | Your TKN0, TKN1 and Unichain Sepolia ETH balances; with no tokens yet it says to mint them from the sandbox |
| 2.4 | If your wallet is on another network | The button reads "Switch to Unichain Sepolia"; click it and approve |
| 2.5 | Optional: open the dialog in another browser and pick "Phone wallet" | A WalletConnect QR code; scanning it with a phone wallet connects that wallet |

## 3. Happy path: a stop-loss that fires

| Step | Do | Expect |
| --- | --- | --- |
| 3.1 | In the sandbox (right column, under the order ticket), click "Mint test tokens" | Two wallet confirmations (TKN0, then TKN1); each shows "confirmed" with a transaction link, and "Your wallet" goes up by 100 of each |
| 3.2 | In "Set a tripwire": Stop-loss, Sell TKN0, amount 1 | "Fire when price falls to" is shown, with presets −0.5% / −1% / −2% |
| 3.3 | Click the −0.5% preset | The trigger fills in, "−0.50% away" appears under it, and a dashed "draft" wire appears on the chart |
| 3.4 | Leave slippage at 1% and attempts at 3 | "You receive at least" shows a TKN1 amount a little under 0.99 |
| 3.5 | Click "Approve TKN0 & arm" | Two confirmations: approve, then create; the order appears under "Your orders" as **Arming**, then **Armed** within a few seconds; an orange wire appears on the chart; "Your wallet" shows 1 TKN0 less and "+1 in open orders" |
| 3.6 | Click "Push price down" in the sandbox | One confirmation; within about 2 seconds of it landing the order shows **Firing**, then **Executed**; a green fill dot appears on the chart |
| 3.7 | Expand the order in "Your orders" | Attempt 1 with three steps (crossed, Reactive fired, executed), each with a block and a transaction link, plus "2 blocks · 2 s" or similar and the amount received |
| 3.8 | Open the Activity tab | Newest first: Executed, Retired: Executed, Fired attempt 1, Armed by Reactive, Order placed, all for your order id |
| 3.9 | Check "Your wallet" | About 0.99 TKN1 more than before, 1 TKN0 less, and the "in open orders" line gone |

## 4. Take-profit

| Step | Do | Expect |
| --- | --- | --- |
| 4.1 | Click "Push price up" once if the price is far below 1.0 | The price moves up about 1% |
| 4.2 | Set: Take-profit, Sell TKN0, amount 1, preset +0.5% | "Fire when price rises to"; the draft wire sits above the price |
| 4.3 | Arm it, then click "Push price up" | **Armed**, then **Firing**, then **Executed** |

## 5. Cancel and refund

| Step | Do | Expect |
| --- | --- | --- |
| 5.1 | Arm a stop-loss at −2% | **Armed** |
| 5.2 | Expand it and click "Cancel & refund" | One confirmation; the order shows **Cancelled** and the 1 TKN0 is back in your wallet |
| 5.3 | Click "Push price down" twice | Nothing fires for the cancelled order; its wire is gone from the chart |

## 6. Input checks (nothing is sent)

| Step | Do | Expect |
| --- | --- | --- |
| 6.1 | Stop-loss, type a trigger above the current price | "This trigger is already at or above the current price, so it would fire now." and the button stays disabled |
| 6.2 | Switch to Take-profit with the same trigger | The message clears, because a take-profit selling TKN0 fires on a rise |
| 6.3 | Type an amount larger than your balance | "You have N TKN0. Mint test tokens from the sandbox below." |
| 6.4 | Disconnect, then click "Connect a wallet to arm" | The wallet dialog opens |

## 7. The safety paths (command line)

Some cases need transactions to land in the same block as each other, which a person clicking cannot do.
The runner stages them and checks each outcome through the indexer.
It needs the indexer running locally (`node indexer/src/main.ts`) and asks for the keystore password once.

```bash
cd Tripwire && scripts/load-test.sh edge
```

Expect three blocks of output:

- Bounce-back: attempt 1 `rejected PriceNotCrossed`, then attempt 2 `executed`.
- Slippage: two `rejected SwapFailed`, then `reactive done (AttemptsExhausted)`, then `vault cancelled`.
- Cancel during flight: `vault cancelled, reactive done (Cancelled); attempt 1: rejected NotOpen`.

For a batch of clean loops and fresh latency figures:

```bash
cd Tripwire && scripts/load-test.sh load 10
```

## 8. Automated tests

```bash
cd Tripwire/contracts && forge test  # 62 tests, includes forks of Unichain Sepolia
```

```bash
cd Tripwire && pnpm -r test && pnpm -r typecheck && pnpm --dir web lint && pnpm --dir web build
```

## 9. If something goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Order stays **Arming** | The indexer or Lasna is slow, or the reactive reserve is empty | Check the status bar: "Indexer in sync" and a reactive reserve above 0 |
| Order stays **Armed** after a push | The push did not cross the trigger | Push again, or use a closer trigger (−0.5%) |
| Order shows **Stopped** | It ran out of attempts (for example the minimum output could not be met) | Expand it and click "Cancel & refund" |
| Status bar says "Indexer offline" | The hosted indexer is down | `ssh ubuntu@162.62.231.147 'sudo systemctl status tripwire-indexer'` |
| "Not enough Unichain Sepolia ETH for gas" | Wallet has no gas | Faucet links in section 0 |

## 10. Demo video script (under 3 minutes)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Landing hero | "DEX traders who want a stop-loss have to run a bot or trust a keeper. Tripwire puts the trigger on-chain with Reactive Network." |
| 0:15 | Scroll to the loop section, click one transaction | "This is a real order: the swap on Unichain, Reactive's reaction on Lasna, and the execution, two blocks apart." |
| 0:35 | Proof section | "Across 60 live loops, the median is two blocks from the crossing swap to the fill." |
| 0:45 | Open the app, connect the wallet | "This is the dashboard, reading live from the indexer." |
| 0:55 | Set a stop-loss at −0.5% and show the draft wire | "I set a wire half a percent below the price and arm it. My tokens are escrowed in the vault." |
| 1:20 | Click "Push price down", watch Armed, Firing, Executed | "I crash the price. Nothing of mine is running off-chain. Reactive sees the swap and calls the vault, which re-checks the price and sells." |
| 1:45 | Expand the order, open the three transactions | "Every attempt is linked on-chain to the swap that caused it, so the latency is verifiable." |
| 2:10 | Safety section of the landing page or the edge-case output | "If the price bounces back first, the vault refuses and Reactive re-arms. A bad fill is rolled back. Cancel works even mid-flight. All proven live." |
| 2:40 | Status bar and README | "Contracts, indexer and dashboard are open source, with every claim backed by a transaction." |

# DoraHacks submission - Tripwire

Copy for the Reactive Omni Buildathon form, track *Every Second Counts*.
Each block below maps to one form field.

## Name

Tripwire: Uniswap V4 stop-loss in two blocks

## Tagline (one line)

Stop-loss and take-profit orders for Uniswap V4 that Reactive Network fires on-chain a median of 2 Unichain blocks after the crossing swap, measured across 61 live loops, with no bot or keeper to keep online.

## Track

Every Second Counts

## Links

- Live app: https://tripwire-kohl.vercel.app (dashboard at https://tripwire-kohl.vercel.app/app)
- Repository: https://github.com/Saber1Y/Tripwire
- Demo video: ADD THE VIDEO LINK BEFORE SUBMITTING
- Indexer API (live data behind the dashboard): http://162.62.231.147:8790/api/latency

## Description

### The mechanism

A Reactive contract on Lasna subscribes to every `Swap` in a Uniswap V4 pool on Unichain Sepolia and keeps each open order in a price-sorted heap.
When a swap moves the price across an order's trigger, it requests a callback to the vault on Unichain, which re-checks the live price with `getSlot0`, enforces the owner's minimum output and swaps through `PoolManager.unlock`, paying the owner directly.

### The problem

A stop-loss on a DEX today means running your own bot, trusting a keeper network or relying on an off-chain filler.
Each of those can be offline, congested or outbid in exactly the minutes a price crashes, and that is when a stop-loss matters.
Tripwire moves the watching on-chain, so there is nothing of the trader's to keep running.

### The number

Across 61 live loops on testnet, every callback reached the vault 1 to 3 Unichain blocks after the swap that crossed its trigger: median 2 blocks, p95 2 blocks.
Measured on a single RPC's wall clock: median 2.0 s, p95 2.8 s.
Every loop is linked on-chain from the crossing swap to the Reactive reaction to the execution, and the dashboard shows each one with its three transactions.

### How it works

1. The trader arms an order in the dashboard: stop-loss or take-profit, trigger price, amount, slippage and up to 5 attempts. Tokens are escrowed in `TripwireVault` on Unichain Sepolia.
2. `TripwireReactive` on Lasna sees `OrderCreated` and pushes the order into a max-heap (stop-losses) or min-heap (take-profits) keyed by trigger price.
3. On every `Swap` in the pool it pops only the orders the new price crossed, capped per event so a reaction stays under Reactive's gas limit, and calls `requestCallbackV_1_0` for each.
4. The callback proxy delivers `execute` to the vault, which is guarded by both `onlyServiceProvider` and the reactive contract's address. The vault re-checks the price and the minimum output before swapping.
5. If the vault refuses, it emits `OrderRejected` instead of reverting. Reactive sees that event and re-arms the order for the next crossing, until it runs out of attempts.

### Safety paths, proven live rather than only in tests

- **Price bounces back before the callback lands:** the vault refuses (`PriceNotCrossed`), Reactive re-arms, and attempt 2 executes on the next crossing (orders #4 and #5).
- **The fill would be below the minimum output:** the swap is rolled back (`SwapFailed`) and retried; after the last attempt Reactive retires the order and the owner cancels for a full refund (order #6).
- **The owner cancels while a callback is in flight:** the callback finds the order closed (`NotOpen`) and trades nothing (order #7).
- **Funds:** escrow per order, reentrancy lock, fee-on-transfer tokens rejected, `minAmountOut` required, and pools with hooks or native currency refused.

### What is live right now

- Both contracts deployed and in use on Unichain Sepolia and Reactive Lasna (addresses below).
- 58 orders, 61 callbacks, every one with an on-chain outcome.
- A hosted dashboard: connect a wallet, mint test tokens, arm an order and push the demo pool's price to watch it fire, with balances, per-order timelines and an activity feed across both chains.
- An indexer that joins the three legs of each loop and serves the latency statistics.
- 104 automated tests: 62 Foundry tests including forks of Unichain Sepolia, 27 indexer tests and 15 web tests.

### Track alignment

*Every Second Counts* asks for time-sensitive DeFi on Unichain Sepolia where seconds decide the outcome.
A stop-loss is that case: the value of a stop is how close to its price it fills.
Tripwire reports latency only in measures that are exact on one chain (Unichain block counts and seconds on Unichain's clock), because cross-chain timestamps are not comparable at one-second resolution; `docs/latency-methodology.md` explains why.

### Honest scope

- Testnet only, with test tokens in our own Uniswap V4 pool. A testnet has no market, so the dashboard's sandbox lets anyone move the price with a real swap to make an order fire.
- Not audited.
- The hosted indexer runs on a single small server.

### Roadmap

- Support more pools by registering them on the vault and subscribing the reactive contract.
- Trailing stops, keeping the trigger in the reactive contract's state and moving it on each swap.
- Partial fills, and a hedge leg on Base Sepolia from the same reactive contract.

## Deployed contracts

| Contract | Chain | Address |
| --- | --- | --- |
| TripwireVault | Unichain Sepolia (1301) | `0x4F7248ca7Ed3A24E5cD12A2D5fb2C3C360Cd5892` |
| TripwireReactive | Reactive Lasna (5318007) | `0xd316a363B1AD478341Ba454Ef909703732aE31AE` |
| Demo pool id | Unichain Sepolia | `0x878beda621992383afc41903f08cb47c959a48a908d5913222fa0748975f23e5` |

## Full-loop transaction hashes

Order #1, the first full loop:

- Origin swap (Unichain Sepolia): https://sepolia.uniscan.xyz/tx/0x9e49b52493a059c778bb1fa48b20d1425ebb53b56c5416e6387f44f9225500eb
- Reaction (Lasna): https://lasna.reactscan.net/tx/0xb18faba052da36789929a0e8357e0ab5711cbe6b883754788661189ca639fb64
- Execution (Unichain Sepolia): https://sepolia.uniscan.xyz/tx/0x73454fac4cb153d025ab768b615c6aa31d64fdf667ecfbba114ae207e5ba0611

Order #2:

- Origin swap: https://sepolia.uniscan.xyz/tx/0xebe4dab45724dd884e898ec8cc9557a467574162273134c66721372e68b59580
- Reaction: https://lasna.reactscan.net/tx/0x7c2af0e4300ee7245f51dceaab14659f82d7158035340b8da48ae82577b51c5b
- Execution: https://sepolia.uniscan.xyz/tx/0x8bcb51a659cfac5e47d25d7125830af300358b6828f2cf2206ffd6a0e32466d0

Order #49, the fastest loop (1 block):

- Origin swap: https://sepolia.uniscan.xyz/tx/0x7b462b65fa585d543765944be5792b3737c8e7ad04267e85b49875a7e45495c3
- Execution: https://sepolia.uniscan.xyz/tx/0x1c2150e399aa3cd1119cf8dee97103bedc2769304bed78460ecc7aee18c805e7

Order #5, bounce-back then retry:

- Refused (`PriceNotCrossed`): https://sepolia.uniscan.xyz/tx/0x60f455923e0e9f1479707290f021bb0dc205513bf2fd036eed08f16818b974dc
- Executed on attempt 2: https://sepolia.uniscan.xyz/tx/0x2a47b58ff78916165c895340ef82b843b59c56daf219e9c963c7ee019f6f2216

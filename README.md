# Pit Lane · Zephyr Market

**[Live Updates ↗](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app) &nbsp; / &nbsp; [Production ↗](https://production-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app) &nbsp; / &nbsp; [Run ten laps ↗](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#how) &nbsp; / &nbsp; [Inside Zephyr ↗](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#zephyr)**

[![Live Updates](https://github.com/zackarychapple/zephyr-market/actions/workflows/live.yml/badge.svg)](https://github.com/zackarychapple/zephyr-market/actions/workflows/live.yml)
[![Production](https://github.com/zackarychapple/zephyr-market/actions/workflows/production.yml/badge.svg)](https://github.com/zackarychapple/zephyr-market/actions/workflows/production.yml)
[![Check market data](https://github.com/zackarychapple/zephyr-market/actions/workflows/test.yml/badge.svg)](https://github.com/zackarychapple/zephyr-market/actions/workflows/test.yml)

**Bitcoin gained 0.016% and lost 0.139% at the same price.** Both results came from one Zephyr build. Each environment compared the price with its own previous release.

[![Pit Lane leaderboard from the first lap of the two-build CI run. Bitcoin ranks second at $44,962.00.](docs/pit-lane.png)](https://zackary-chapple-31393-zephyr-market-zephyr-market-b231439e6-ze.zephyrcloud.app/?track=live)

## Replay the finish

Open either replay. Check the build number and timestamp, then compare the Bitcoin rows. Both links open the same immutable version.

| Replay | Previous BTC | Captured BTC | Change | Rank |
| --- | ---: | ---: | ---: | ---: |
| [Live Updates](https://zackary-chapple-31393-zephyr-market-zephyr-market-b231439e6-ze.zephyrcloud.app/?track=live) | $44,955.00 | $44,962.00 | **+0.016%** | 2 |
| [Production](https://zackary-chapple-31393-zephyr-market-zephyr-market-b231439e6-ze.zephyrcloud.app/?track=production) | $45,024.37 | $44,962.00 | **−0.139%** | 4 |

[Inspect the six quotes and both comparisons](https://zackary-chapple-31393-zephyr-market-zephyr-market-b231439e6-ze.zephyrcloud.app/snapshot.json) · [Open the next lap](https://zackary-chapple-31394-zephyr-market-zephyr-market-96eadee11-ze.zephyrcloud.app/?track=live) · [See the CI run](https://github.com/zackarychapple/zephyr-market/actions/runs/50931779432) · [See the promotion](https://github.com/zackarychapple/zephyr-market/actions/runs/50932072395)

The page includes all six prices and both comparisons. Open an old version and you can still see the market it captured. The browser never calls CoinGecko.

## Ten laps. One release.

| Circuit | Target | What happens |
| --- | --- | --- |
| **Inner loop** · [Live Updates](.github/workflows/live.yml) | 1 minute | A Vers VM fetches six USD quotes. GitHub Actions validates the data, builds the page and publishes a new Zephyr version. |
| **Outer loop** · [Production](.github/workflows/production.yml) | 10 minutes | A separate workflow promotes the latest eligible live version. Production reuses its HTML and prices without another build. |

[Race the two loops](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#how) in 15 seconds. [Try a promotion](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#zephyr) to see which version each environment serves. Both simulations run in your browser.

GitHub starts each workflow on a ten-minute schedule. The live job targets ten captures, one minute apart, then deletes the VM. [GitHub can delay scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Refresh the page to see the latest build. Check the capture time above the leaderboard.

### What Zephyr controls

1. The `live-updates` tag selects CI builds from `main`.
2. The [Live Updates environment](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/snapshot.json) follows that tag. Its URL stays the same as versions change.
3. The [Production environment](https://production-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/snapshot.json) points to a specific version. The promotion workflow checks the previous production snapshot before it moves that pointer.

You can return Production to a retained version with its original prices. The [operations guide](docs/operations.md) covers setup, credentials, costs and rollback.

## Run locally

Use Node.js 24. The local build reads [CoinGecko Simple Price](https://docs.coingecko.com/reference/simple-price) directly. It needs no deployment credentials.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open `dist/index.html`. The first snapshot has no previous prices. See [the price calculations](scripts/market.mjs), [Vers integration](scripts/vers.mjs) and [Zephyr promotion checks](scripts/zephyr.mjs).

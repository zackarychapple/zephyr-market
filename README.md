# Pit Lane · Zephyr Market

**[Live Updates ↗](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app) &nbsp; / &nbsp; [Production ↗](https://production-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app) &nbsp; / &nbsp; [Replay prices ↗](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#how) &nbsp; / &nbsp; [Inside Zephyr ↗](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#zephyr)**

[![Live Updates](https://github.com/zackarychapple/zephyr-market/actions/workflows/live.yml/badge.svg)](https://github.com/zackarychapple/zephyr-market/actions/workflows/live.yml)
[![Production](https://github.com/zackarychapple/zephyr-market/actions/workflows/production.yml/badge.svg)](https://github.com/zackarychapple/zephyr-market/actions/workflows/production.yml)
[![Check market data](https://github.com/zackarychapple/zephyr-market/actions/workflows/test.yml/badge.svg)](https://github.com/zackarychapple/zephyr-market/actions/workflows/test.yml)

**Cardano finished first in Live Updates and last in Production at the same price.** Both environments served the same Zephyr version. Each compared ADA with its own previous release.

[![Pit Lane leaderboard at 00:15:19 UTC. ADA leads at $0.125467.](docs/pit-lane.png)](https://zackary-chapple-31400-zephyr-market-zephyr-market-8ac63ed0b-ze.zephyrcloud.app/?track=live)

## Replay the finish

Open the two views below. Check the capture time and compare the ADA rows.

| View | Previous ADA | Captured ADA | Change | Rank |
| --- | ---: | ---: | ---: | ---: |
| [Live Updates](https://zackary-chapple-31400-zephyr-market-zephyr-market-8ac63ed0b-ze.zephyrcloud.app/?track=live) | $0.125408 | $0.125467 | **+0.047%** | 1 |
| [Production](https://zackary-chapple-31400-zephyr-market-zephyr-market-8ac63ed0b-ze.zephyrcloud.app/?track=production) | $0.125892 | $0.125467 | **−0.338%** | 6 |

[Inspect the six quotes](https://zackary-chapple-31400-zephyr-market-zephyr-market-8ac63ed0b-ze.zephyrcloud.app/snapshot.json) · [See the CI run](https://github.com/zackarychapple/zephyr-market/actions/runs/50933099252) · [See the promotion](https://github.com/zackarychapple/zephyr-market/actions/runs/50933213196)

[![The replay shows five saved captures. The selected capture was at 00:15:19 UTC.](docs/replay.png)](https://zackary-chapple-31400-zephyr-market-zephyr-market-8ac63ed0b-ze.zephyrcloud.app/#how)

Select **Replay 10 min** to step through recorded prices. The green marker follows the selected capture. The white marker on the red track marks the previous production capture when it falls in the window. Each change uses the first available price in the window. Gaps stay visible.

### Read the lap times

[Open the timing breakdown](https://zackary-chapple-31400-zephyr-market-zephyr-market-8ac63ed0b-ze.zephyrcloud.app/#timings) for the [preceding live build](https://github.com/zackarychapple/zephyr-market/actions/runs/50932586951). Vers took 1,003 ms to start. Its 947 ms execution included a 76 ms CoinGecko request. Zephyr reported 1,573 ms for deployment, including 1,147 ms for target updates. The runner verified the version in another 830 ms.

The page shows the previous live build’s timings because Zephyr receives the page before its own deployment completes. Each GitHub Actions summary records the current run. [See what each timer measures](docs/operations.md#read-the-lap-times).

## How the two workflows run

| Circuit | Target | What happens |
| --- | --- | --- |
| **Inner loop** · [Live Updates](.github/workflows/live.yml) | 1 minute | A Vers VM fetches six USD quotes. GitHub Actions validates the data, builds the page and publishes a new Zephyr version. |
| **Outer loop** · [Production](.github/workflows/production.yml) | 10 minutes | A separate workflow promotes the latest eligible live version. Production reuses its HTML and prices without another build. |

[Replay the last ten minutes](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#how). [Inspect the Zephyr configuration](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#zephyr) and open either environment.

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

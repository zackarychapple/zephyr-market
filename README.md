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

## Follow a coin through ten minutes

Select **Replay 10 min** and choose a coin. **Price Change** compares its price with the preceding live capture. **Lap Time** adds Vers execution, the Zephyr CLI and live verification. Select **Open version** to see the page exactly as Zephyr published it.

[![Pit Lane shows the deployment stages and price change for a recorded lap.](docs/replay.png)](https://zackary-chapple-31422-zephyr-market-zephyr-market-282752d65-ze.zephyrcloud.app/#how)

The inner track changes with each lap. Its segments show how much time each stage took. The outer track shows the most recent measured Production promotion at the start of the run.

### Read the lap times

[Open the ten-lap replay](https://zackary-chapple-31422-zephyr-market-zephyr-market-282752d65-ze.zephyrcloud.app/#how) · [Check the CI measurements](https://github.com/zackarychapple/zephyr-market/actions/runs/50933472272)

The [timing breakdown](https://zackary-chapple-31422-zephyr-market-zephyr-market-282752d65-ze.zephyrcloud.app/#timings) shows where each release spent time. Across ten captures, the median Zephyr deployment took **1.422 seconds**. The median asset upload took 217 ms. The median target update took 1,049 ms.

[Production reused an existing version](https://github.com/zackarychapple/zephyr-market/actions/runs/50934075522). The promotion request took 108 ms. Verification took another 2,375 ms, including the retry delay.

The page shows the previous live build’s timings because Zephyr receives the page before its own deployment completes. Each GitHub Actions summary records the current run. [See what each timer measures](docs/operations.md#read-the-lap-times).

### What does a run cost?

The [two-lap run](https://github.com/zackarychapple/zephyr-market/actions/runs/50936334714) used one Vers VM for **66.60 seconds**. At [Vers list prices](https://vers.sh/pricing), that came to an estimated **$0.000794** for the VM, or **$0.000397 per lap**.

The [cost table](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#vers-costs) shows up to five recent runs. GitHub Actions calculates each estimate after VM deletion. The next live build publishes it. [How the estimate works](docs/operations.md#estimate-vers-costs).

## How the two workflows run

| Circuit | Target | What happens |
| --- | --- | --- |
| **Inner loop** · [Live Updates](.github/workflows/live.yml) | 1 minute | A Vers VM fetches six USD quotes. GitHub Actions validates the data, builds the page and publishes a new Zephyr version. |
| **Outer loop** · [Production](.github/workflows/production.yml) | 10 minutes | A separate workflow promotes the latest eligible live version. Production reuses its HTML and prices without another build. |

[Replay the last ten minutes](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#how). [Inspect the Zephyr configuration](https://live-updates-zephyr-market-zephyr-market-zackarychapple-ze.zephyrcloud.app/#zephyr) and open either environment.

GitHub starts each workflow on a ten-minute schedule. The live job targets ten captures, one minute apart, then deletes the VM. [GitHub can delay scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). The environment pages check for a newer version every 30 seconds. A version link always opens the saved release.

The leaderboard shows each coin’s quote time in UTC. When CoinGecko repeats a quote, the page leaves that coin unranked and shows its recent trend. A fresh quote at the same price shows a zero change.

**Trend** compares the first and last live captures available in the past ten minutes. The heading shows the actual time between them. Each dot marks a capture. Dashed lines span gaps over 90 seconds. All six charts use the same percentage scale. **Vs prev.** compares the current price with the previous version in the selected environment.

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

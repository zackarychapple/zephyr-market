# Run Pit Lane on Zephyr

This repository uses the `zephyr-market` application in the `zephyr-market` project under `zackarychapple`. For a fork, update both identifiers in the [Zephyr client](../scripts/zephyr.mjs) and the repository links in [the page](../site/index.html).

## Prepare GitHub Actions

1. Link the GitHub Actions actor to Zephyr. Give the actor permission to deploy to both environments.
2. Save an organization [Zephyr CI token](https://docs.zephyr-cloud.io/features/ci-tokens) as the Actions secret `ZE_CI_TOKEN`. Replace it before it expires.
3. Save the [Vers](https://vers.sh/) API key as the Actions secret `VERS_API_KEY`. The key must permit image imports and VM creation, execution and deletion.
4. Keep **Production** disabled during setup. Enable **Live Updates**.
5. Set the repository variable `MARKET_MODE` to `bootstrap`. Run **Live Updates** manually from `main`. Save the version URL from the log.

Bootstrap publishes one snapshot with no previous prices. Only a manual run can use bootstrap mode. Never put credentials in the website, a workflow file or the VM image.

## Connect the tag and environments

Open the application in Zephyr. Use **DevOps → Tags** and **DevOps → Environments**.

| Object | Configuration | Expected result |
| --- | --- | --- |
| Tag `live-updates` | Branch equals `main` **AND** CI Status equals `true` | The tag selects the bootstrap build. |
| Environment `live-updates` | Follow the `live-updates` tag | The environment and tag have the same snapshot ID. |
| Environment `production` | Select a specific version | Production keeps that version when a build moves the tag. |

Use the bootstrap version as the first production baseline for a new app. Keep the existing production baseline when you reconnect an app.

1. Set `MARKET_MODE` to `live`. This enables scheduled builds.
2. Run **Live Updates** from `main`. Select two captures to check consecutive builds. Select ten for a full run.
3. Inspect `snapshot.json` at each version URL. Check the previous builds and URLs under `comparisons.live` and `comparisons.production`.
4. Enable **Production**. Run it once. Check that the production snapshot and immutable URL match the promoted build.

## How the two loops run

Both workflows use `*/10 * * * *`. [GitHub schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) have a five-minute minimum. GitHub can delay or drop scheduled jobs. In public repositories, GitHub can disable schedules after 60 days without activity.

- **Inner loop.** [Live Updates](../.github/workflows/live.yml) starts one [Vers VM](../scripts/vers.mjs) per run. The VM uses one vCPU, 256 MiB of memory and a Python image. Each scheduled run targets ten captures, 60 seconds apart. A manual run takes one, two or ten captures. Bootstrap always takes one.
- **Outer loop.** [Production](../.github/workflows/production.yml) promotes the latest eligible live version. It skips the write when Production already serves that version.

The VM requests full-precision USD prices and update times from CoinGecko. GitHub Actions validates the response and reads both previous versions. The [build](../scripts/build.mjs) rejects missing quotes, nonpositive prices, quotes older than ten minutes and timestamps that move backward. If all timestamps repeat or any timestamp regresses, the job retries once after 20 seconds. It rejects any remaining regression. A repeated price with a newer quote time is a valid zero change.

The [promotion check](../scripts/zephyr.mjs) stops if the tag and environment disagree, the live URL differs from the latest version, or Production has changed since capture. Wait for a fresh live build before you retry. A pending approval does not confirm a deployment.

## Costs, pause and rollback

Vers can charge for compute and storage. The first run imports a reusable Python image. Each run requests VM deletion during cleanup. The VM also has a 15-minute workload limit and requests deletion when that workload exits. Check Vers for remaining computers with the `zephyr-market` label after a cancellation.

Remove `MARKET_MODE` to block new releases. Cancel active runs and verify VM deletion. To roll back, select a retained production version in Zephyr. Verify the build and prices. Run a new live build against that baseline before you resume promotions.

## Read the lap times

Each Live Updates run writes one row per verified lap to its GitHub Actions summary. All times use milliseconds.

| Measurement | Start and end |
| --- | --- |
| Vers startup | The runner sends the create request and receives confirmation that the VM is ready. This excludes image lookup and import. |
| Vers execution | The runner sends the execution request and receives the result. This includes Python and CoinGecko. The job sums both executions if it retries. |
| CoinGecko | Python opens the HTTPS request and reads the response body inside the VM. |
| Retry wait | The runner waits 20 seconds before a second request. This delay is separate from lap time. |
| Assets and snapshot | Zephyr measures both uploads. They can overlap. |
| Target updates | Zephyr sends the build metadata and waits for the deployment targets to update. |
| Zephyr deploy | Zephyr starts a new build and reports the edge deployment. This includes uploads and target updates. |
| Full CLI | The runner starts the Zephyr CLI and waits for it to exit. |
| Verification | The runner checks the tag, environment, immutable URL and build ID. This includes retries. |

Production reports its promotion request and verification separately. If Production already serves the live version, the workflow skips the request.

The published page shows the previous live build’s times. The current build finishes publishing after its files are complete. GitHub caches the last verified live timing record and the last verified production promotion separately. A missing cache entry or a different build ID leaves the timing section off the page. The workflow log retains the measurements.

## Replay prices

The replay covers the ten minutes ending with the last completed live lap. Each step links to its Zephyr version. The page matches each timing record to its release by build ID. It skips releases without a complete set of timings. The timestamps show any gaps.

**Price Change** compares the selected asset with the previous live capture. The leaderboard uses the previous version in the selected environment as its baseline.

**Lap Time** adds Vers execution, the full Zephyr CLI time and live verification. It excludes VM startup, page generation, queue time and the wait between captures. The CLI overhead equals the full CLI time minus the deployment time. This keeps the four inner segments separate.

The outer track shows the promotion request and verification from the latest successful production timing record available when the live run started. Its link opens the corresponding CI run. The verification time can include a retry delay.

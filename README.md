# Zephyr Market

Each Zephyr version contains a USD price snapshot for Bitcoin, Ethereum, Solana, XRP, Dogecoin and Cardano. The source is [CoinGecko Simple Price](https://docs.coingecko.com/reference/simple-price).

Pit Lane shows the leaderboard, an example of the price calculations and a Zephyr release simulator. The simulator changes only the diagram. An unset `MARKET_MODE` prevents publication.

## Compare releases

Live Updates targets a new build every two minutes. Production selects the current live version every ten minutes. Production promotes the same Zephyr version without rebuilding it.

Each build reads the previous immutable snapshot from each environment. It stores both comparisons in `snapshot.json`. For example, a change from $100 to $90 in Live Updates is −10%. If production previously showed $80, the same $90 release shows +12.5% in production. A missing predecessor gives a null comparison.

The build stops on incomplete, invalid or stale prices. A promotion stops if the tag differs from Live Updates or the production baseline has changed. A pending approval does not count as a deployment.

## Check locally

Use Node.js 24. Run `npm ci --ignore-scripts` and `npm test`. Run `npm run build` to fetch prices and generate `dist/index.html` and `dist/snapshot.json`. Open the HTML file directly. The local build makes no deployment and has no previous version.

## Activate the demo

1. Verify the local page. Enable the Live Updates and Production workflows. Leave `MARKET_MODE` unset until you are ready to publish.
2. Link the GitHub workflow actor to Zephyr. Store an organization [CI token](https://docs.zephyr-cloud.io/features/ci-tokens) as the repository secret `ZE_CI_TOKEN`. Grant the actor access to this application and its deployment targets.
3. Set the repository variable `MARKET_MODE` to `bootstrap`. Run **Live Updates** manually once from main. Record the immutable URL.
4. In Zephyr, select the `zephyr-market` app in project `zephyr-market` under `zackarychapple`. Create the `live-updates` tag for CI builds on main. Configure the Live Updates environment (`live-updates`) to follow this tag. Set `production` to manual promotion. Use the bootstrap version as the initial baseline. Confirm that production does not follow the main branch or the live tag.
5. Set `MARKET_MODE` to `live`. Run **Live Updates** manually. Verify the immutable URL, tag and environment. Run **Production** and verify the same version ID.
6. Start the timer when the page is ready for recurring releases.

## Vers timer

[GitHub scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) have a five-minute minimum and can start late. A [Vers Linux VM](https://docs.vers.sh/overview) can dispatch the live workflow every two minutes. Production uses GitHub cron. Runner queues and network delays can affect both schedules.

Use a small systemd VM with curl. Keep the VM awake while the demo runs. Active compute can incur charges. The VM needs only a fine-grained GitHub token scoped to this repository with Actions write access. Keep the Vers API key on the provisioning machine and the Zephyr token in GitHub Actions.

1. Install the dispatch token as a root-only file at `/etc/zephyr-market/github` with mode 0600.
2. Install `ops/dispatch.sh` at `/usr/local/lib/zephyr-market/dispatch.sh` with mode 0755.
3. Copy both unit files from `ops/` to `/etc/systemd/system/`.
4. Run `systemctl daemon-reload`. Run `systemctl enable --now zephyr-market.timer`.
5. Check `systemctl list-timers zephyr-market.timer` and the GitHub Actions run history.

To pause, remove `MARKET_MODE`. Stop the timer with `systemctl disable --now zephyr-market.timer`. Put the VM to sleep when it is idle.

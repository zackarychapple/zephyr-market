# Zephyr Market

Show developers how a Zephyr deployment changes the prices that visitors see. Each version contains a CoinGecko USD snapshot. Show the previous price and the change for each asset in the selected environment.

## Platform

Public web page and GitHub repository. Live Updates targets a new version every two minutes. Production targets promotion every ten minutes. Keep production history separate.

## Stack

Pit Lane is a static page with a leaderboard and a release simulator. GitHub Actions builds the page and publishes it to Zephyr Cloud. A Vers timer can trigger the build every two minutes.

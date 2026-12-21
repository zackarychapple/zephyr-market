#!/bin/sh
set -eu
# Pass the token through stdin. Keep it out of process arguments and logs.
token=$(cat "$CREDENTIALS_DIRECTORY/github")
test -n "$token"
printf 'Authorization: Bearer %s\n' "$token" |
  curl --fail --silent --show-error --max-time 30 --output /dev/null \
    --header @- --header 'Accept: application/vnd.github+json' \
    --header 'Content-Type: application/json' \
    --data '{"ref":"main"}' \
    https://api.github.com/repos/zackarychapple/zephyr-market/actions/workflows/live.yml/dispatches

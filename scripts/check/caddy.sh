#!/usr/bin/env bash
# `pnpm check:caddy`: the repository's Caddyfile checked by a pinned Caddy (ADR-0119; the owner's decision 5 of
# 2026-12-02; BL-134). Run by CI's "caddy" job and by hand. It never reaches a real host: the release archive comes
# from GitHub's release page and every address it serves is 127.0.0.1.
#
#   1. Fetches caddy 2.8.4's official linux amd64 release archive once into a cache outside the repository and checks
#      its SHA-512 against the value below on every run (a mismatch stops the run). Nothing is committed.
#   2. `caddy validate` on infra/caddy/Caddyfile with invented example.test hosts. The file imports the deploy
#      script's /etc/caddy/upstream.caddy, which exists only on a server, so the copy validated here differs in that
#      one path and nothing else (checked).
#   3. `caddy fmt` leaves the file unchanged.
#   4. The access-log filter (access_log), taken from the Caddyfile as written, is served on 127.0.0.1 and sent the
#      requests that carry a customer token, an API key, a cookie or a device credential; the run fails if any of
#      them reaches the log, or if the log line for each request is missing.
set -euo pipefail

CADDY_VERSION=2.8.4
CADDY_ARCHIVE="caddy_${CADDY_VERSION}_linux_amd64.tar.gz"
# From the release's caddy_2.8.4_checksums.txt (A-454).
CADDY_SHA512=b8bec15d14fb033562af9f207850027bcbaa1f891edc9efe00d38bf39e1bf9944f8b6b8eba041ddd4c171cd70c905174c704d705be2f23bc678fe1eaf37a2485
CADDY_URL="https://github.com/caddyserver/caddy/releases/download/v${CADDY_VERSION}/${CADDY_ARCHIVE}"

root=$(cd "$(dirname "$0")/../.." && pwd)
caddyfile="$root/infra/caddy/Caddyfile"
cache="${CADDY_CACHE_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/hakorem/caddy-$CADDY_VERSION}"
work=$(mktemp -d)
caddy_pid=''
cleanup() {
  if [ -n "$caddy_pid" ]; then kill "$caddy_pid" 2>/dev/null || true; wait "$caddy_pid" 2>/dev/null || true; fi
  rm -rf "$work"
}
trap cleanup EXIT
fail() { echo "check:caddy: $*" >&2; exit 1; }

# 1. The pinned release, checked on every run.
mkdir -p "$cache"
if [ ! -f "$cache/$CADDY_ARCHIVE" ]; then
  curl -fsSL --proto '=https' --retry 2 -o "$cache/$CADDY_ARCHIVE.part" "$CADDY_URL"
  mv "$cache/$CADDY_ARCHIVE.part" "$cache/$CADDY_ARCHIVE"
fi
echo "$CADDY_SHA512  $cache/$CADDY_ARCHIVE" | sha512sum --check --quiet - || fail "the archive's SHA-512 is not the pinned one; delete $cache and look before trusting it"
tar -xzf "$cache/$CADDY_ARCHIVE" -C "$work" caddy
caddy="$work/caddy"
"$caddy" version | grep -q "^v$CADDY_VERSION " || fail "the binary is not caddy $CADDY_VERSION"

# 2. Validate, with invented hosts and the deploy script's upstream file in a temporary place.
echo 'reverse_proxy api-green:3000' > "$work/upstream.caddy"
sed "s#import /etc/caddy/upstream.caddy#import $work/upstream.caddy#" "$caddyfile" > "$work/Caddyfile"
changed=$(diff "$caddyfile" "$work/Caddyfile" | grep -c '^>' || true)
expected=$(grep -c 'import /etc/caddy/upstream.caddy' "$caddyfile" || true)
[ "$expected" -ge 1 ] && [ "$changed" = "$expected" ] || fail "the copy should differ from the Caddyfile only in the upstream import ($changed lines changed, $expected expected)"
env -i PATH="$PATH" HOME="$work" \
  ACME_EMAIL=ops@example.test DOMAIN_APEX=example.test DOMAIN_APP=app.example.test DOMAIN_API=api.example.test \
  DOMAIN_INVESTORS=investors.example.test PUBLIC_MEDIA_BASE_URL=https://media.example.test \
  PUBLIC_API_URL=https://api.example.test \
  "$caddy" validate --config "$work/Caddyfile" --adapter caddyfile > "$work/validate.log" 2>&1 \
  || { cat "$work/validate.log" >&2; fail 'caddy validate refused infra/caddy/Caddyfile'; }
grep -q 'Valid configuration' "$work/validate.log" || { cat "$work/validate.log" >&2; fail 'caddy validate did not say "Valid configuration"'; }
echo "caddy $CADDY_VERSION: infra/caddy/Caddyfile is a valid configuration"

# 3. Formatted as caddy fmt writes it.
# caddy 2.8's fmt prints the formatted file and exits 1 when it differs from the input.
if ! "$caddy" fmt "$caddyfile" > "$work/formatted" 2> "$work/fmt.log" || ! diff -u "$caddyfile" "$work/formatted" >&2; then
  cat "$work/fmt.log" >&2
  fail 'infra/caddy/Caddyfile is not as caddy fmt writes it (caddy fmt --overwrite fixes it)'
fi

# 4. The access log's filter, served from the Caddyfile's own (access_log) snippet.
awk '/^\(access_log\) \{$/ { on = 1 } on { print } on && /^\}$/ { exit }' "$caddyfile" > "$work/access_log.caddy"
grep -q 'format filter' "$work/access_log.caddy" || fail 'the Caddyfile has no (access_log) snippet with a filter (BL-134)'
port="${CADDY_CHECK_PORT:-18093}"
cat > "$work/serve.caddy" <<EOF
{
	admin off
	auto_https off
	persist_config off
}
import $work/access_log.caddy
http://127.0.0.1:$port {
	import access_log
	respond "ok" 200
}
EOF
env -i PATH="$PATH" HOME="$work" "$caddy" run --config "$work/serve.caddy" --adapter caddyfile > "$work/access.log" 2> "$work/caddy.log" &
caddy_pid=$!
for _ in $(seq 1 50); do
  if curl -fsS -o /dev/null "http://127.0.0.1:$port/ready" 2>/dev/null; then break; fi
  sleep 0.1
done
curl -fsS -o /dev/null "http://127.0.0.1:$port/ready" || { cat "$work/caddy.log" >&2; fail 'the filter test server did not start'; }

# Every value below is invented and built here; a prefix and a marker are what the log must never show.
marker="nolog$RANDOM$RANDOM"
requests=(
  "/v1/shop/orders/track/trk_${marker}a"
  "/v1/shop/receipts/rcp_${marker}b/pdf"
  "/v1/shop/quotes/quo_${marker}c"
  "/v1/shop/documents/doc_${marker}d"
  "/r/${marker}eeeeeeeeeeeeeeeeeeee"
  "/track/trk_${marker}f"
  "/v1/files/download?signature=${marker}g&expires=1"
)
for path in "${requests[@]}"; do curl -fsS -o /dev/null "http://127.0.0.1:$port$path"; done
curl -fsS -o /dev/null -H "Authorization: Bearer hk_live_${marker}.h" -H "X-Api-Key: hk_live_${marker}.i" \
  -H "Cookie: __Host-hk_session=${marker}j" -H "X-Device-Credential: hkdev_${marker}k" "http://127.0.0.1:$port/v1/orders"
kill "$caddy_pid"; wait "$caddy_pid" 2>/dev/null || true; caddy_pid=''

lines=$(grep -c '"uri"' "$work/access.log" || true)
[ "$lines" -ge $(( ${#requests[@]} + 1 )) ] || { cat "$work/caddy.log" >&2; fail "the access log has $lines request lines, fewer than the requests sent"; }
if grep -E "$marker|trk_|rcp_|quo_|doc_|hk_live_|hkdev_|__Host-" "$work/access.log" >&2; then
  fail 'a token, key, cookie or credential reached the access log (above)'
fi
grep -q '"uri":"/v1/shop/orders/track/:redacted"' "$work/access.log" || fail 'the token route is not logged as /v1/shop/orders/track/:redacted'
grep -q '"uri":"/v1/files/download?:redacted"' "$work/access.log" || fail 'the query string is not logged as ?:redacted'
echo "caddy $CADDY_VERSION: the access log writes $lines request lines with no token, key, cookie or credential"

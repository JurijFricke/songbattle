#!/usr/bin/env bash
# Run as root on the server: accept web traffic only from Cloudflare.
# Usage: cloudflare-only.sh path/to/Caddyfile
# The address ranges are the ones Caddy trusts. Running it again adds new ones.
set -euo pipefail

rules=/etc/iptables/rules.v4
web=(-p tcp -m state --state NEW -m multiport --dports '80,443' -j ACCEPT)

ranges=$(grep 'trusted_proxies static' "$1" | tr ' \t' '\n\n' |
  grep -E '^([0-9]+\.){3}[0-9]+/[0-9]+$')
[ -n "$ranges" ] || { echo "No address ranges found in $1." >&2; exit 1; }

# The running firewall: add the ranges before the final reject, then close the
# rule that let everyone in.
for range in $ranges; do
  iptables -C INPUT -s "$range" "${web[@]}" 2>/dev/null && continue
  position=$(iptables -S INPUT | grep '^-A' | grep -n -- '-j REJECT' |
    head -1 | cut -d: -f1)
  iptables -I INPUT "${position:?no final reject rule}" -s "$range" "${web[@]}"
done
while iptables -C INPUT "${web[@]}" 2>/dev/null; do
  iptables -D INPUT "${web[@]}"
done

# The same for the next boot.
cp "$rules" "$rules.before-cloudflare-only"
new=$(mktemp)
awk -v ranges="$(echo $ranges)" '
  /^-A INPUT .*--dports 80,443 -j ACCEPT$/ {
    if (!done) {
      count = split(ranges, list, " ")
      for (i = 1; i <= count; i++)
        print "-A INPUT -s " list[i] " -p tcp -m state --state NEW -m multiport --dports 80,443 -j ACCEPT"
      done = 1
    }
    next
  }
  { print }
' "$rules" >"$new"
iptables-restore --test <"$new"
cat "$new" >"$rules"
rm "$new"
echo "Web ports now accept only $(echo "$ranges" | wc -l) Cloudflare ranges."

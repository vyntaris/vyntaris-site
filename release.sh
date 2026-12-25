#!/bin/bash
# Puts the newest ISO's version, date and checksum on the site. .github/workflows/release.yml runs it.
set -euo pipefail
cd "$(dirname "$0")"
dl=https://dl.vyntarisos.com
sum="$(curl -fsS "$dl/SHA256SUMS" | awk '/vyntaris-x86_64\.iso$/ { print $1 }')"
[[ "$sum" =~ ^[0-9a-f]{64}$ ]] || { echo "no checksum at $dl/SHA256SUMS" >&2; exit 1; }
day="$(date -u -d "$(curl -fsSI "$dl/vyntaris-x86_64.iso" | sed -n 's/^last-modified: //Ip' | tr -d '\r')" +%F)"
# the ISO's own release: the one whose SHA256SUMS is the same
version=""
while read -r tag url; do
    if curl -fsSL "$url" | grep -q "$sum"; then version="${tag#v}"; break; fi
done < <(curl -fsS "https://api.github.com/repos/vyntaris/vyntaris/releases?per_page=30" |
    python3 -c 'import json,sys
for r in json.load(sys.stdin):
    for a in r["assets"]:
        if a["name"] == "SHA256SUMS": print(r["tag_name"], a["browser_download_url"])')
[ -n "$version" ] || { echo "no release has this ISO's checksum ($sum)" >&2; exit 1; }
sed -i -E \
    -e "s|(data-release=\"version\">)[^<]*|\1$version|" \
    -e "s|(data-release=\"date\" datetime=\")[^\"]*(\">)[^<]*|\1$day\2$(LC_ALL=C date -d "$day" '+%-d %B %Y')|" \
    -e "s|(data-release=\"sum\">)[^<]*|\1$sum|" \
    -e "s|(\"softwareVersion\": \")[^\"]*|\1$version|" \
    -e "s|(\"datePublished\": \")[^\"]*|\1$day|" index.html download/index.html
echo "$version, $day, $sum"

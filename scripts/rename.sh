#!/usr/bin/env bash
# Turn the template into your plugin. Run it once, right after "Use this template".
#
# Usage: scripts/rename.sh [--no-key] <slug> <Display Name> <ENV_PREFIX> <owner>
#   scripts/rename.sh weather-lookup "Weather Lookup" WEATHER palewire
#   scripts/rename.sh --no-key weather-lookup "Weather Lookup" WEATHER palewire
#
# --no-key swaps in a client for a public API that needs no key: no credentials
# file, no apiKey setting, and a retry on rate limits and server errors.
#
# It replaces the placeholder names everywhere, renames the files, and then you
# run `npm install`, `npm run format`, `npm run plugin:build` and `npm run check`.
set -euo pipefail

no_key=0
if [ "${1:-}" = "--no-key" ]; then no_key=1; shift; fi

slug="${1:?slug, such as weather-lookup}"
display="${2:?display name, such as \"Weather Lookup\"}"
prefix="${3:?environment prefix, such as WEATHER}"
owner="${4:?GitHub owner, such as palewire}"

case "$slug" in *[!a-z0-9-]*|-*|*-) echo "slug must be lowercase letters, digits and dashes" >&2; exit 1 ;; esac
case "$prefix" in *[!A-Z0-9_]*|"") echo "prefix must be capitals, digits and underscores" >&2; exit 1 ;; esac

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

camel="$(printf '%s' "$display" | sed -E 's/[^A-Za-z0-9]+/ /g' | awk '{for(i=1;i<=NF;i++)printf "%s%s",toupper(substr($i,1,1)),substr($i,2)}')"
snake="$(printf '%s' "$slug" | tr '-' '_')"
# A class name cannot start with a digit, so "101domain MCP" would give an invalid
# "101domainMCPClient". Put "Plugin" in front when that happens.
case "$camel" in [0-9]*) camel="Plugin${camel}"; echo "Note: the name starts with a digit, so class names start with Plugin (for example ${camel}Client)." ;; esac

# The variants are copied in after the replacement, so leave them out of it only when unused.
files="$(git ls-files -z 2>/dev/null | tr '\0' '\n' | grep -v -E '^(package-lock\.json|assets/icon\.png|scripts/rename\.sh)$' || true)"
[ -n "$files" ] || files="$(find . -type f -not -path './node_modules/*' -not -path './.git/*' -not -name package-lock.json -not -name icon.png -not -name rename.sh)"

# Longest names first, so "example-plugin" is not caught by a shorter pattern.
printf '%s\n' "$files" | xargs -d '\n' sed -i \
  -e "s#palewire/example-plugin#${owner}/${slug}#g" \
  -e "s#example-plugin#${slug}#g" \
  -e "s#example_lookup#${snake}#g" \
  -e "s#EXAMPLE_API_KEY#${prefix}_API_KEY#g" \
  -e "s#ExampleClient#${camel}Client#g" \
  -e "s#ExampleError#${camel}Error#g" \
  -e "s#example-client#${slug}-client#g" \
  -e "s#Example Plugin#${display}#g" \
  -e "s#Example lookup#${display} lookup#g"

if [ "$no_key" = 1 ]; then
  cp scripts/variants/no-key/src/example-client.ts src/example-client.ts
  cp scripts/variants/no-key/src/example-client.test.ts src/example-client.test.ts
  cp scripts/variants/no-key/src/index.ts src/index.ts
  rm -f src/credentials.ts src/credentials.test.ts
  # Rename the copied files the same way, then drop the key from the manifest and the guide.
  sed -i \
    -e "s#example-plugin#${slug}#g" -e "s#example_lookup#${snake}#g" \
    -e "s#example-client#${slug}-client#g" -e "s#ExampleClient#${camel}Client#g" \
    -e "s#ExampleError#${camel}Error#g" -e "s#Example Plugin#${display}#g" \
    -e "s#Example lookup#${display} lookup#g" src/example-client.ts src/example-client.test.ts src/index.ts
  node -e '
    const fs = require("fs");
    const m = JSON.parse(fs.readFileSync("openclaw.plugin.json", "utf8"));
    delete m.configSchema.properties;
    delete m.uiHints;
    fs.writeFileSync("openclaw.plugin.json", JSON.stringify(m, null, 2) + "\n");
  '
  sed -i '/src\/credentials.ts/d' AGENTS.md
  sed -i '/^- The API key goes in a header only/,/^  keys\.$/d' AGENTS.md
  sed -i 's#, "src/credentials.ts"##' vitest.config.ts
fi
rm -rf scripts/variants

mv src/example-client.ts "src/${slug}-client.ts"
mv src/example-client.test.ts "src/${slug}-client.test.ts"
mv skills/example-plugin "skills/${slug}"

[ "$no_key" = 1 ] && echo "Keyless variant applied. Check README.md for any mention of an API key."
echo "Renamed to ${slug}. Next: npm install, npm run format, npm run plugin:build, npm run check."

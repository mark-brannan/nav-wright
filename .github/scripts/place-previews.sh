#!/usr/bin/env bash
# place-previews: move each holding branch's built site, downloaded to
# PREVIEW_DIR/<slug>/, to playground-dist/preview/<slug>/ beside main's. It runs
# none of a branch's code. A preview that did not build is left out with a
# warning. Run from main's checkout once main's build has filled
# playground-dist/.
#
#   PREVIEWS     the JSON array preview-branches.mjs --json prints
#   PREVIEW_DIR  where the preview artifacts were downloaded
#   SITE_URL     the site's root URL, for the links in the job summary
set -euo pipefail

: "${PREVIEWS:?}" "${PREVIEW_DIR:?}"
site=${SITE_URL:-}
summary=${GITHUB_STEP_SUMMARY:-/dev/null}

[ -d playground-dist ] || { echo "place-previews: no playground-dist/; build main first" >&2; exit 2; }

echo '### Previews' >> "$summary"
jq -r '.[] | [.slug, .branch, .sha] | @tsv' <<< "$PREVIEWS" |
  while IFS=$'\t' read -r slug branch sha; do
    # preview-branches.mjs makes slugs safe as one path segment; hold that here too.
    [[ $slug =~ ^[a-z0-9_][a-z0-9._-]*$ ]] || { echo "::warning::$branch has no usable slug ($slug), so the site goes without its preview"; continue; }
    if [ ! -f "$PREVIEW_DIR/$slug/index.html" ]; then
      echo "::warning::the preview of $branch at ${sha:0:7} did not build, so the site goes without it"
      continue
    fi
    mkdir -p playground-dist/preview
    mv "$PREVIEW_DIR/$slug" "playground-dist/preview/$slug"
    echo "- [$branch]($site/preview/$slug/) at \`${sha:0:7}\`" >> "$summary"
  done

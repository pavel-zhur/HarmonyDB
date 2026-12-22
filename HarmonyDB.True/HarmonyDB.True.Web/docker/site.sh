#!/bin/sh
# Run by nginx's image when True's container starts (/docker-entrypoint.d): tells the web server the address the site
# is opened at — the pages' own addresses in their heads (canonical, hreflang) are made with it (nginx.conf).
#
#   TRUE_SITE_ORIGIN          this site, e.g. https://… (no slash at the end)

set -eu

if ! printf '%s' "${TRUE_SITE_ORIGIN:-}" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$'; then
    echo "site: TRUE_SITE_ORIGIN is not set right: '${TRUE_SITE_ORIGIN:-}'" >&2
    exit 1
fi

printf 'set $site_origin "%s";\n' "$TRUE_SITE_ORIGIN" > /etc/nginx/snippets/site.conf

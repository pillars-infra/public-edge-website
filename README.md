# Public Edge Website

Source for **[pbedge.org](https://pbedge.org)**, the bilingual product site of
[Public Edge Manager](https://github.com/pillars-infra/public-edge-manager).
It presents regional delivery, healthy exit selection and inspection
capabilities without exposing private routes, addresses, tenants, credentials
or management topology.

## Live pages

`scripts/build-live.mjs` copies the reviewed static pages into `_site/` and adds
pages generated from the product repository at build time:

| Path | Source |
| --- | --- |
| `/wiki/` | [public-edge-manager Wiki](https://github.com/pillars-infra/public-edge-manager/wiki), one crawlable page per Wiki page |
| `/community/` | GitHub Discussions in public categories (Announcements, Q&A, Ideas, Show and tell, Polls) and the latest Releases |
| `/sitemap.xml`, `/robots.txt`, `/CNAME`, `/live.json` | generated for the custom domain |

The `pages` workflow rebuilds and deploys on every push to `main`, every three
hours, on `workflow_dispatch` and on `repository_dispatch`
(`wiki-updated`, `discussions-updated`, `release-published`). Pull requests run
the same build and checks without deploying. All Markdown is rendered with raw
HTML escaped, and the build fails if generated pages contain private addresses
or key material, so the last good deployment stays live.

Settings in `live.config.json`: product repository, domain, navigation and the
Discussion categories that may be shown. Internal agent task pools are excluded
by marker.

## Domain

`pbedge.org` (and `www.pbedge.org`) are DNS-only CNAMEs to
`pillars-infra.github.io` in Cloudflare; GitHub Pages serves the custom domain
and issues its certificate. The Pages custom domain and HTTPS enforcement are
declared in `re8ch/service-backend` `operations/github-presence/presence.yaml`.

## Local build

```sh
node --test scripts/test-live.mjs
node scripts/build-live.mjs   # set GITHUB_TOKEN to avoid API rate limits
python3 -m http.server -d _site
```

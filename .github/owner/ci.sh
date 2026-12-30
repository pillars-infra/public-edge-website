set -euo pipefail
git ls-files -z -- '*.js' '*.mjs' '*.cjs' | xargs -0 -r -n1 node --check

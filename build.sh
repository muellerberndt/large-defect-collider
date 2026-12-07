#!/bin/sh
set -eu
cd "$(dirname "$0")"
# The crate ships with both exact finite patches embedded. Pass a separate output
# path to place the browser module alongside a static site or a CLI distribution.
output=${1:-target/lss.wasm}
mkdir -p "$(dirname "$output")"
cargo test --offline --quiet --all-targets
cargo build --offline --release --bin lss
rustc --edition=2021 --target wasm32-unknown-unknown --crate-name lss --crate-type cdylib \
  -C opt-level=s -C panic=abort -C strip=symbols -A dead_code src/wasm.rs -o "$output"
printf '%s\n' "Native runner: target/release/lss" "Browser module: $output"
# The shipped module has a receipt with its digest and compiler. verify.mjs refuses a shipped module that differs.
recorded=$(sed -n 's/.*"rustc": "\(.*\)",/\1/p' docs/LSS/engine/module.json)
[ "$(rustc --version)" = "$recorded" ] || printf '%s\n' "This compiler differs from the recorded one ($recorded). The module bytes may differ from the receipt."

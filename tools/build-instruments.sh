#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p target
rustc --edition=2021 --test src/instruments.rs -o target/test-collider-instruments
target/test-collider-instruments
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown \
  -C opt-level=s -C panic=abort -C strip=symbols src/instruments.rs -o docs/LSS/engine/instruments.wasm
rustc --edition=2021 --test src/spectral_guide.rs -o target/spectral-guide-tests
target/spectral-guide-tests
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown \
  -C opt-level=s -C panic=abort -C strip=symbols src/spectral_guide.rs -o docs/LSS/engine/guide.wasm
rustc --edition=2021 --test src/exchange_sector.rs -o target/exchange-sector-tests
target/exchange-sector-tests
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown \
  -C opt-level=s -C panic=abort -C strip=symbols src/exchange_sector.rs -o docs/LSS/engine/exchange.wasm
rustc --edition=2021 --test src/colour_sector.rs -o target/colour-sector-tests
target/colour-sector-tests
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown \
  -C opt-level=s -C panic=abort -C strip=symbols src/colour_sector.rs -o docs/LSS/engine/colour.wasm
rustc --edition=2021 --test src/material_wave.rs -o target/material-wave-tests
target/material-wave-tests
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown \
  -C opt-level=s -C panic=abort -C strip=symbols src/material_wave.rs -o docs/LSS/engine/material-wave.wasm
rustc --edition=2021 --test src/encounter_swap.rs -o target/encounter-swap-tests
target/encounter-swap-tests
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown \
  -C opt-level=s -C panic=abort -C strip=symbols src/encounter_swap.rs -o docs/LSS/engine/encounter-swap.wasm

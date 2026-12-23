#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .test
cache=.test/photon-rs-0.3.3.crate
if [[ ! -f "$cache" ]]; then
  curl --fail --location --proto '=https' https://static.crates.io/crates/photon-rs/photon-rs-0.3.3.crate -o "$cache"
fi
echo "06e9b6d764d6656aba14f5ae43fbf48ce98ff1b1a6beb4d2e801eb0729f88773  $cache" | sha256sum --check
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
tar -xf "$cache" --strip-components=1 -C "$build"
# The upstream crate guards two DOM helpers and js_sys noise by target,
# even when wasm-bindgen is disabled. Only expose the card ABI on NanoJS.
sed -i '/^pub mod noise;/d' "$build/src/lib.rs"
sed -i 's/cfg(all(target_arch = "wasm32", not(target_os = "wasi")))/cfg(feature = "enable_wasm")/' "$build/src/transform.rs"
cp scripts/card.rs "$build/src/card.rs"
printf '\nmod card;\n' >> "$build/src/lib.rs"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/.test/photon-target}"
cargo build --manifest-path "$build/Cargo.toml" --locked --release --lib --target wasm32-unknown-unknown --no-default-features
gzip -9n < "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/photon_rs.wasm" > assets/photon.wasm.gz
{
  echo 'Photon 0.3.3 by Silvia O’Dwyer and contributors, Apache-2.0'
  echo 'https://github.com/silvia-odwyer/photon'
  echo 'Modified for social-link-img. Added card rendering and disabled browser bindings and noise.'
  tr -d '\r' < "$build/LICENSE.md" | sed 's/[[:blank:]]*$//'
} > assets/Photon-LICENSE.txt

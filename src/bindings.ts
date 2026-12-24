import { initSync, Renderer } from "@takumi-rs/wasm"

// Vite bundles this entry inside the factory so each plugin owns the wasm-bindgen state.
export function createBindings() {
  return { initSync, Renderer }
}

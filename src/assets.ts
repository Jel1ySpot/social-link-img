import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const root = existsSync(join(here, "assets")) ? here : join(here, "..")

export function readAsset(name: string) {
  return readFileSync(join(root, "assets", name))
}

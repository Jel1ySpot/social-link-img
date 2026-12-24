// The same ESM is mounted in the browser. Resolve Node modules only on the host.
export const host =
  typeof window === "undefined"
    ? {
        fs: await import("node:fs"),
        path: await import("node:path"),
        url: await import("node:url"),
        crypto: await import("node:crypto"),
        zlib: await import("node:zlib"),
      }
    : undefined

export function readAsset(name: string) {
  const { fs, path, url } = host!
  const here = path.dirname(url.fileURLToPath(import.meta.url))
  const root = fs.existsSync(path.join(here, "assets")) ? here : path.join(here, "..")
  return fs.readFileSync(path.join(root, "assets", name))
}

export function unpack(name: string) {
  const data = host!.zlib.gunzipSync(readAsset(name))
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}

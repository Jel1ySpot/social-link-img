// The same bundle is mounted in the browser. Resolve Node modules only on the host.
export const host =
  typeof window === "undefined"
    ? {
        fs: process.getBuiltinModule("node:fs"),
        path: process.getBuiltinModule("node:path"),
        crypto: process.getBuiltinModule("node:crypto"),
        zlib: process.getBuiltinModule("node:zlib"),
      }
    : undefined

export function readAsset(name: string) {
  const { fs, path } = host!
  const here = typeof __dirname === "string" ? __dirname : import.meta.dirname
  const root = fs.existsSync(path.join(here, "assets")) ? here : path.join(here, "..")
  return fs.readFileSync(path.join(root, "assets", name))
}

export function unpack(name: string) {
  const data = host!.zlib.gunzipSync(readAsset(name))
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}

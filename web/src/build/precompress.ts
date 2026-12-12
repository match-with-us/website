import { file, Glob, gzipSync, write } from "bun";

// Leave binary assets such as WOFF2 intact. Vite recreates dist/client on every build.
const assets = new Glob("dist/client/**/*.{js,css,svg,txt}");
for await (const path of assets.scan(".")) {
  const source = await file(path).arrayBuffer();
  const gzip = gzipSync(source, { level: 9 });
  if (gzip.byteLength < source.byteLength) await write(`${path}.gz`, gzip);
}

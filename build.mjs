import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

const files = ["index.html", "ride.html", "ride.css", "after-hours.css", "simulation.js", "city-layout.js"];
await mkdir("dist", { recursive: true });
await Promise.all(files.map(file => copyFile(file, `dist/${file}`)));
await build({
  entryPoints: ["ride.js"],
  outfile: "dist/ride.js",
  bundle: true,
  format: "esm",
  minify: true,
  legalComments: "eof"
});

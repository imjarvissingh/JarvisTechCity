import { build } from "esbuild";

await build({
  entryPoints: ["ride.js"],
  outfile: "../ride.js",
  bundle: true,
  format: "iife",
  minify: true,
  legalComments: "eof"
});

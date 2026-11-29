import * as esbuild from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

mkdirSync("dist", { recursive: true });

await esbuild.build({
  entryPoints: ["src/lambda.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  outfile: "dist/lambda.js",
  sourcemap: true,
});

await esbuild.build({
  entryPoints: ["src/migrate-lambda.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  outfile: "dist/migrate-lambda.js",
  sourcemap: true,
});

// Bundle SQL migrations next to migrate handler for Lambda invoke from CI
rmSync("dist/drizzle", { recursive: true, force: true });
cpSync(join("..", "packages", "db", "drizzle"), join("dist", "drizzle"), {
  recursive: true,
});

// Bundle research/capability JSON so Lambda can serve problem + capability APIs
rmSync(join("dist", "data"), { recursive: true, force: true });
cpSync(join("..", "data"), join("dist", "data"), { recursive: true });

console.log(
  "Built api/dist/lambda.js + migrate-lambda.js + drizzle/ + data/",
);

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
import { spawnSync } from "child_process";

const root = process.cwd();
const dist = join(root, "cpanel-dist");
const nextDir = join(root, ".next");
const publicDir = join(root, "public");

if (!existsSync(join(nextDir, "BUILD_ID"))) {
  console.error("Missing .next build — run `npm run build` first.");
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

function copyDirFiltered(src, dest, skipNames) {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src)) {
    if (skipNames.has(name)) continue;
    const from = join(src, name);
    const to = join(dest, name);
    const st = statSync(from);
    if (st.isDirectory()) copyDirFiltered(from, to, skipNames);
    else cpSync(from, to);
  }
}

copyDirFiltered(nextDir, join(dist, ".next"), new Set(["cache", "standalone", "trace"]));
cpSync(publicDir, join(dist, "public"), { recursive: true });
cpSync(join(root, "next.config.mjs"), join(dist, "next.config.mjs"));
cpSync(join(root, "content"), join(dist, "content"), { recursive: true });
if (existsSync(join(root, "package-lock.json"))) {
  cpSync(join(root, "package-lock.json"), join(dist, "package-lock.json"));
}

const server = `const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const port = parseInt(process.env.PORT || "3000", 10);
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();
app.prepare().then(() => {
  createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  }).listen(port, () => console.log("IAU Mashhad 3D on", port));
});
`;

mkdirSync(join(dist, "dist"), { recursive: true });
writeFileSync(join(dist, "dist", "server.cjs"), server);
writeFileSync(join(dist, "server.js"), server);

writeFileSync(
  join(dist, "package.json"),
  JSON.stringify(
    {
      name: "iau-mashhad-3d",
      version: "1.0.0",
      private: true,
      main: "dist/server.cjs",
      scripts: { start: "node dist/server.cjs" },
      engines: { node: ">=18" },
      dependencies: {
        next: "14.2.35",
        react: "^18.3.1",
        "react-dom": "^18.3.1",
        three: "^0.187.0",
        "@react-three/fiber": "^8.18.0",
        "@react-three/drei": "^9.122.0",
        zustand: "^5.1.0",
      },
    },
    null,
    2,
  ) + "\n",
);

const rsf = join(dist, ".next", "required-server-files.json");
if (existsSync(rsf)) {
  const data = JSON.parse(readFileSync(rsf, "utf8"));
  data.appDir = ".";
  data.relativeAppDir = ".";
  if (data.config?.experimental) data.config.experimental.outputFileTracingRoot = "";
  writeFileSync(rsf, JSON.stringify(data));
}

console.log("Installing production node_modules into cpanel-dist ...");
const npm = spawnSync(
  process.platform === "win32" ? "npm.cmd" : "npm",
  ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"],
  {
    cwd: dist,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production" },
    shell: process.platform === "win32",
  },
);
if (npm.status !== 0) process.exit(1);

writeFileSync(
  join(dist, "CPANEL.txt"),
  [
    "IAU Mashhad 3D — cPanel",
    "",
    "1) Upload iau-mashhad-3d-cpanel.tar.gz and extract",
    "2) Node.js App startup file: dist/server.cjs",
    "3) Prefer not re-running NPM Install (modules included)",
    "4) Stop → Start",
    "",
  ].join("\n"),
);

const tgz = join(root, "iau-mashhad-3d-cpanel.tar.gz");
rmSync(tgz, { force: true });
const tar = spawnSync("tar", ["-czf", tgz, "-C", dist, "."], { stdio: "inherit" });
if (tar.status !== 0) console.warn("tar.gz failed");
else console.log("Created iau-mashhad-3d-cpanel.tar.gz");

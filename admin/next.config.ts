import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(projectRoot, "..");

function readRootEnv(): Record<string, string> {
  const envPath = path.join(repoRoot, ".env");
  if (!fs.existsSync(envPath)) {
    return {};
  }

  const values: Record<string, string> = {};

  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    if (line.startsWith("export ")) {
      line = line.slice("export ".length).trim();
    }

    const separator = line.indexOf("=");
    if (separator <= 0) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (value.length >= 2) {
      const quote = value[0];
      if ((quote === '"' || quote === "'") && value.endsWith(quote)) {
        value = value.slice(1, -1);
      }
    }

    values[key] = value;
  }

  return values;
}

// The admin panel shares the repository-root .env (for example NEXT_PUBLIC_API_URL).
const rootEnv = readRootEnv();

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_API_URL:
      rootEnv.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8080",
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: projectRoot,
  },
};

export default nextConfig;

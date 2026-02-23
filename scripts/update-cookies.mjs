#!/usr/bin/env node
/**
 * update-cookies.mjs
 *
 * Reads a Zillow Cookie header value and writes it to ZILLOW_COOKIES in .env.local.
 *
 * Usage (paste cookies as CLI argument):
 *   node scripts/update-cookies.mjs "_pxvid=abc; zguid=123; ..."
 *
 * Usage (pipe from clipboard on Windows):
 *   Get-Clipboard | node scripts/update-cookies.mjs
 *
 * Or run via pnpm:
 *   pnpm update-cookies "_pxvid=abc; zguid=123; ..."
 */

import { readFileSync, writeFileSync, existsSync } from "fs";
import { createInterface } from "readline";
import { resolve } from "path";

const ENV_FILE = resolve(process.cwd(), ".env.local");
const KEY = "ZILLOW_COOKIES";

async function getCookieValue() {
  // Prefer CLI argument
  const arg = process.argv[2]?.trim();
  if (arg) return arg;

  // Otherwise read from stdin (piped input)
  if (!process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, terminal: false });
    const lines = [];
    for await (const line of rl) {
      lines.push(line.trim());
    }
    const value = lines.join(" ").trim();
    if (value) return value;
  }

  // Interactive prompt
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question("Paste your Zillow Cookie header value:\n> ", (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function updateEnvFile(cookieValue) {
  const line = `${KEY}="${cookieValue}"`;

  if (!existsSync(ENV_FILE)) {
    writeFileSync(ENV_FILE, line + "\n", "utf8");
    return "created";
  }

  const original = readFileSync(ENV_FILE, "utf8");
  const regex = new RegExp(`^${KEY}=.*$`, "m");

  if (regex.test(original)) {
    const updated = original.replace(regex, line);
    writeFileSync(ENV_FILE, updated, "utf8");
    return "updated";
  } else {
    const updated = original.trimEnd() + "\n" + line + "\n";
    writeFileSync(ENV_FILE, updated, "utf8");
    return "appended";
  }
}

const cookieValue = await getCookieValue();

if (!cookieValue) {
  console.error("Error: no cookie value provided.");
  process.exit(1);
}

// Strip a leading "Cookie: " prefix in case the user copied the full header line
const stripped = cookieValue.replace(/^cookie:\s*/i, "");

// Extract only the allowed cookies
const ALLOWED_COOKIES = ["_pxvid", "pxcts", "zguid", "zgsession", "AWSALB", "AWSALBCORS", "JSESSIONID"];
const cleaned = stripped
  .split(";")
  .map((c) => c.trim())
  .filter((c) => ALLOWED_COOKIES.some((name) => c.startsWith(name + "=")))
  .join("; ");

const action = updateEnvFile(cleaned);
console.log(`✓ ${KEY} ${action} in .env.local`);
console.log(`  ${cleaned.slice(0, 80)}${cleaned.length > 80 ? "…" : ""}`);

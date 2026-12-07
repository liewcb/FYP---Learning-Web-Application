// Resets two-step verification for one account, for an administrator who has
// lost the phone with their authenticator app. It removes the account's linked
// authenticator apps; at the next login (with the password) Athenix asks them
// to scan a new QR code with their new phone.
//
// Run from any folder (it reads apps/web/.env.local itself), e.g. from apps/web:
//   node scripts/reset-two-step.mjs <username or email>           (shows what it would remove)
//   node scripts/reset-two-step.mjs <username or email> --apply   (removes it)
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (in .env.local, which
// git ignores, or the shell). Only someone with the secret key can do this,
// which is the point: check who is asking before running it.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import { createClient } from "@supabase/supabase-js";

const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, "..", ".env.local");

async function findUser(admin, identifier) {
  if (identifier.includes("@")) {
    const email = identifier.toLowerCase();

    for (let page = 1; ; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });

      if (error) throw new Error(`Unable to list users: ${error.message}`);

      const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);

      if (user) return user;
      if (data.users.length < 1000) return null;
    }
  }

  const { data: profile, error } = await admin
    .from("profiles")
    .select("id")
    .eq("username", identifier.toLowerCase())
    .maybeSingle();

  if (error) throw new Error(`Unable to look up the username: ${error.message}`);
  if (!profile) return null;

  const { data, error: userError } = await admin.auth.admin.getUserById(profile.id);

  if (userError) throw new Error(`Unable to load the account: ${userError.message}`);

  return data.user;
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const identifier = args.find((arg) => !arg.startsWith("--"))?.trim();

  if (!identifier) {
    console.error("Usage: node scripts/reset-two-step.mjs <username or email> [--apply]");
    process.exit(1);
  }

  if (existsSync(envFile)) {
    const values = parseEnv(readFileSync(envFile, "utf8").replace(/^﻿/, ""));

    for (const [key, value] of Object.entries(values)) {
      process.env[key] ??= value;
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    console.error(`Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (looked in ${envFile}).`);
    process.exit(1);
  }

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const user = await findUser(admin, identifier);

  if (!user) {
    console.error(`No account found for "${identifier}".`);
    process.exit(1);
  }

  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: user.id });

  if (error) throw new Error(`Unable to list authenticator apps: ${error.message}`);

  const factors = data.factors ?? [];

  console.log(`Account: ${user.email} (${user.id})`);

  if (factors.length === 0) {
    console.log("No authenticator app is linked. Nothing to reset.");
    return;
  }

  for (const factor of factors) {
    console.log(`  ${factor.factor_type} ${factor.status}, linked ${factor.created_at}`);
  }

  if (!apply) {
    console.log(`\nThis would remove ${factors.length} authenticator app(s). Run again with --apply to do it.`);
    return;
  }

  for (const factor of factors) {
    const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({
      id: factor.id,
      userId: user.id,
    });

    if (deleteError) throw new Error(`Unable to remove ${factor.id}: ${deleteError.message}`);
  }

  console.log(`\nRemoved. At the next login, ${user.email} will be asked to scan a new QR code.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

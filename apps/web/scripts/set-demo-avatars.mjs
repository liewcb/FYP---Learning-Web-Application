// Gives the demo accounts profile pictures: nine upload a photo to Supabase
// Storage and the rest get one of the Athenix preset avatars. Admin accounts,
// and accounts whose name or username includes victor, shim, admin or chee
// been, are left as they are.
//
// The photos are uploaded the way the app does it: the script starts a session
// as each of those students and uploads through it, so Storage records them as
// the owner (they can later replace or remove it in the app) and the same
// row-level security applies. The session comes from a one-time sign-in link
// made with the secret key: no email is sent, no password is needed, and the
// students' passwords are not changed. Presets are set with the secret key.
//
// Run from any folder (it reads apps/web/.env.local itself), e.g. from apps/web:
//   node scripts/set-demo-avatars.mjs           (shows the plan, changes nothing)
//   node scripts/set-demo-avatars.mjs --apply   (makes the changes)
// Options: --photos=<folder> to read the photos from somewhere else.
//
// Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and
// SUPABASE_SECRET_KEY (in .env.local, which git ignores, or the shell), and the
// 20261206062339_avatar_presets migration applied (presets are refused before it).
// The photos (256x256 WebP) are not kept in git. Running it again replaces the
// pictures again; replaced uploads are deleted.

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

import { createClient } from "@supabase/supabase-js";

const here = dirname(fileURLToPath(import.meta.url));
const photoOption = process.argv.find((arg) => arg.startsWith("--photos="));
const photoFolder = photoOption ? photoOption.slice("--photos=".length) : join(here, "demo-avatars", "photos");
const manifestFile = join(here, "..", "public", "avatar-presets", "manifest.json");
const envFile = join(here, "..", ".env.local");

/** Accounts never touched, matched against the full name and the username. */
export const EXCLUDED = /victor|shim|admin|chee\s*been/i;

/** Username -> photo file in the photo folder (256x256 WebP). */
export const PHOTOS = {
  chloelau: "chloelau.webp",
  gohzhihao: "gohzhihao.webp",
  limjiahui: "limjiahui.webp",
  danielho: "danielho.webp",
  ravikumar: "ravikumar.webp",
  tiffanykoh: "tiffanykoh.webp",
  chongkx: "chongkx.webp",
  ongmeiling: "ongmeiling.webp",
  arjunnair: "arjunnair.webp",
};

/** Username -> preset avatar (see public/avatar-presets/manifest.json). */
export const PRESETS = {
  tanweijie: "athenix-avatar-28", // night-owl coder: owl with headphones
  nuraisyah: "athenix-avatar-01",
  hafizismail: "athenix-avatar-16",
  kavithaselvam: "athenix-avatar-09",
  sitihajar: "athenix-avatar-15",
  wongjunkit: "athenix-avatar-02",
  priyaramesh: "athenix-avatar-21",
  leechunwai: "athenix-avatar-07",
  tehpeishan: "athenix-avatar-10",
  kennethtay: "athenix-avatar-18",
  irfanrahman: "athenix-avatar-08",
  aisharahim: "athenix-avatar-12",
  ngyixuan: "athenix-avatar-03",
  chanweilun: "athenix-avatar-11",
  yaphuimin: "athenix-avatar-06",
  danialyusof: "athenix-avatar-23",
  lowxinyi: "athenix-avatar-26",
  farahnadia: "athenix-avatar-30",
  ethangoh: "athenix-avatar-20", // final-year student: graduate cap
  joshualim: "athenix-avatar-29",
  nurulamira: "athenix-avatar-27",
};

/** For accounts not listed above: owls, so no face is guessed for an unknown name. */
export const SPARE_PRESETS = [
  "athenix-avatar-25",
  "athenix-avatar-26",
  "athenix-avatar-27",
  "athenix-avatar-28",
  "athenix-avatar-29",
  "athenix-avatar-30",
];

const storagePath = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;

/** What to do for each profile: skip, upload a photo, or set a preset. */
export function planAvatars(profiles) {
  let spare = 0;

  return [...profiles]
    .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? ""))
    .map((profile) => {
      const label = `${profile.full_name ?? ""} ${profile.username ?? ""}`;

      if (profile.role === "admin" || EXCLUDED.test(label)) {
        return { profile, action: "skip" };
      }

      const photo = PHOTOS[profile.username];

      if (photo) {
        return { profile, action: "photo", file: photo };
      }

      const preset = PRESETS[profile.username] ?? SPARE_PRESETS[spare++ % SPARE_PRESETS.length];

      return { profile, action: "preset", preset };
    });
}

export async function listProfiles(supabase) {
  const profiles = [];

  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, username, role, avatar_path")
      .order("id")
      .range(from, from + 999);

    if (error) {
      throw new Error(`Could not read profiles: ${error.message}`);
    }

    profiles.push(...data);

    if (data.length < 1000) {
      return profiles;
    }
  }
}

/**
 * Deletes an uploaded picture the profile no longer uses (presets are not
 * files). Tried as the student first, as the app would; the secret key cleans
 * up older files that have no owner.
 */
async function removeOldUpload(clients, profile, keep) {
  const old = profile.avatar_path;

  if (!old || old === keep || !storagePath.test(old) || !old.startsWith(`${profile.id}/`)) {
    return;
  }

  for (const client of clients) {
    const { data, error } = await client.storage.from("avatars").remove([old]);

    if (!error && data?.length) {
      return;
    }
  }

  console.warn(`  (could not delete the old picture ${old})`);
}

/**
 * Starts a session as a student, through the app's public key, so what follows
 * is done as that student. The secret key makes a one-time sign-in link for
 * them (like a magic link, but nothing is emailed) and the script uses it at
 * once; their password is neither needed nor changed.
 */
export function studentSessions({ url, publishableKey, admin, connect = createClient }) {
  return async (profile) => {
    if (!publishableKey) {
      throw new Error("set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to upload as the student");
    }

    const { data, error } = await admin.auth.admin.getUserById(profile.id);
    const email = data?.user?.email;

    if (error || !email) {
      throw new Error(`could not find the student's sign-in email: ${error?.message ?? "no email"}`);
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link?.properties?.hashed_token;

    if (linkError || !tokenHash) {
      throw new Error(`could not make a sign-in link for ${email}: ${linkError?.message ?? "no token"}`);
    }

    const student = connect(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signedIn, error: verifyError } = await student.auth.verifyOtp({
      token_hash: tokenHash,
      type: link.properties.verification_type ?? "magiclink",
    });

    if (verifyError || !signedIn?.session) {
      throw new Error(`could not sign in as ${email}: ${verifyError?.message ?? "no session"}`);
    }

    return student;
  };
}

/** A photo: uploaded and set by the student themselves, as in the app. */
async function uploadAsStudent(admin, step, signInAs) {
  const { profile } = step;
  const student = await signInAs(profile);

  try {
    const path = `${profile.id}/${randomUUID()}.webp`;
    const { error: uploadError } = await student.storage
      .from("avatars")
      .upload(path, readFileSync(join(photoFolder, step.file)), {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`upload failed: ${uploadError.message}`);
    }

    const { data, error } = await student
      .from("profiles")
      .update({ avatar_path: path })
      .eq("id", profile.id)
      .select("id");

    if (error || !data?.length) {
      await student.storage.from("avatars").remove([path]);
      throw new Error(`profile update failed: ${error?.message ?? "no row changed"}`);
    }

    await removeOldUpload([student, admin], profile, path);
  } finally {
    await student.auth.signOut().catch(() => undefined);
  }
}

export async function applyStep(admin, step, signInAs) {
  const { profile } = step;

  if (step.action === "photo") {
    await uploadAsStudent(admin, step, signInAs);
    return;
  }

  const value = `preset:${step.preset}`;
  const { error } = await admin.from("profiles").update({ avatar_path: value }).eq("id", profile.id);

  if (error) {
    const hint = error.code === "23514" ? " (apply the 20261206062339_avatar_presets migration first)" : "";
    throw new Error(`profile update failed: ${error.message}${hint}`);
  }

  await removeOldUpload([admin], profile, value);
}

async function main() {
  // apps/web/.env.local, wherever the script is run from; values already set in the shell win.
  // (Read here rather than with --env-file, and without a leading byte-order mark, which
  // some Windows editors add and which would hide the first setting.)
  if (existsSync(envFile)) {
    const values = parseEnv(readFileSync(envFile, "utf8").replace(/^\uFEFF/, ""));

    for (const [key, value] of Object.entries(values)) {
      process.env[key] ??= value;
    }
  }

  const applying = process.argv.includes("--apply");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !secretKey) {
    console.error(`Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (looked in ${envFile}).`);
    process.exit(1);
  }

  const missingPhotos = Object.values(PHOTOS).filter((file) => !existsSync(join(photoFolder, file)));

  if (missingPhotos.length > 0) {
    console.error(`Missing photos in ${photoFolder}: ${missingPhotos.join(", ")}`);
    process.exit(1);
  }

  const presetNames = new Map(JSON.parse(readFileSync(manifestFile, "utf8")).map((item) => [item.id, item.alt]));
  const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const signInAs = studentSessions({ url, publishableKey, admin });
  const plan = planAvatars(await listProfiles(admin));

  for (const step of plan) {
    const who = `${step.profile.full_name || "(no name)"} @${step.profile.username ?? "?"}`.padEnd(44);
    const what =
      step.action === "skip"
        ? "skip"
        : step.action === "photo"
          ? `photo  ${step.file}`
          : `preset ${step.preset} (${presetNames.get(step.preset) ?? "unknown"})`;
    console.log(`${who} ${what}`);
  }

  const count = (action) => plan.filter((step) => step.action === action).length;
  const listed = new Set(plan.map((step) => step.profile.username));
  const absent = [...Object.keys(PHOTOS), ...Object.keys(PRESETS)].filter((name) => !listed.has(name));

  console.log(`\n${count("photo")} photos, ${count("preset")} presets, ${count("skip")} skipped.`);

  if (absent.length > 0) {
    console.log(`Not found in this project (ignored): ${absent.join(", ")}`);
  }

  if (count("photo") > 0 && !publishableKey) {
    console.log("To upload the photos as the students, set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }

  if (!applying) {
    console.log("Nothing changed. Run again with --apply to make these changes.");
    return;
  }

  let failed = 0;

  for (const step of plan.filter((item) => item.action !== "skip")) {
    try {
      await applyStep(admin, step, signInAs);
    } catch (error) {
      failed += 1;
      console.error(`FAILED ${step.profile.full_name || step.profile.id}: ${error.message}`);

      if (String(error.message).includes("avatar_presets migration")) {
        break;
      }
    }
  }

  console.log(failed === 0 ? "Done." : `Done, with ${failed} failure(s).`);
  process.exitCode = failed === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

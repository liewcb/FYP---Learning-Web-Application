// Fills the forum and the learning material library with demo content written
// by the mock student accounts, so the demo does not start from empty pages.
//
// What it adds (content in scripts/demo-content/forum-library.mjs):
//   * forum threads with topics, comments, replies and upvotes, spread over
//     the last few weeks, one with a PDF attachment;
//   * one rule-breaking thread reported by two students, so Admin > Report
//     review has a case to decide;
//   * library materials with real PDF files: published ones (approved by an
//     administrator), two waiting in Admin > Library and one rejected.
//
// Run from any folder (it reads apps/web/.env.local itself), e.g. from apps/web:
//   node scripts/seed-demo-forum-library.mjs            (shows the plan, changes nothing)
//   node scripts/seed-demo-forum-library.mjs --apply    (adds what is missing)
//   node scripts/seed-demo-forum-library.mjs --remove   (deletes only what this script added)
//
// Running --apply again skips anything already there (matched by author and
// title), so it is safe to repeat. --remove matches the same way.
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY, plus
// NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for the reports (they are sent as the
// reporting student, through the app's submit_report function, like the
// avatar script does for photos). Rows are written with the secret key so the
// dates can be set in the past. Approving a material notifies its author, as
// it would in the app, and is recorded in the admin audit log.

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

import { createClient } from "@supabase/supabase-js";

import { MATERIALS, THREADS, UPVOTERS } from "./demo-content/forum-library.mjs";
import { EXCLUDED, listProfiles, studentSessions } from "./set-demo-avatars.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, "..", ".env.local");

const LIBRARY_BUCKET = "library-materials";
const FORUM_BUCKET = "forum-attachments";
const PDF = "application/pdf";
const HOUR = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// A small PDF writer: A4 pages, Helvetica, headings, paragraphs and bullets.
// Enough for readable study notes without adding a dependency.

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 56;

/** Approximate Helvetica width, in points, of one character at 1pt. */
function charWidth(ch) {
  if ("il.,:;'|!".includes(ch)) return 0.28;
  if ("fjrt()[] -".includes(ch)) return 0.33;
  if ("mwMW".includes(ch)) return 0.83;
  if (ch >= "A" && ch <= "Z") return 0.67;
  return 0.54;
}

function wrap(text, size, width) {
  const lines = [];
  let line = "";
  let lineWidth = 0;

  for (const word of text.split(/\s+/).filter(Boolean)) {
    const wordWidth = [...word].reduce((sum, ch) => sum + charWidth(ch), 0) * size;
    const space = line ? charWidth(" ") * size : 0;

    if (line && lineWidth + space + wordWidth > width) {
      lines.push(line);
      line = word;
      lineWidth = wordWidth;
    } else {
      line = line ? `${line} ${word}` : word;
      lineWidth += space + wordWidth;
    }
  }

  if (line) lines.push(line);
  return lines;
}

/** PDF strings: ASCII only, with (, ) and \ escaped. */
function pdfText(text) {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/([\\()])/g, "\\$1");
}

/** Builds a PDF for one material: title, a subject line, then its body blocks. */
export function buildPdf({ title, subject, author, body }) {
  const width = PAGE_WIDTH - MARGIN * 2;
  const pages = [[]];
  let y = PAGE_HEIGHT - MARGIN;

  const put = (font, size, x, text, gapAfter = 0) => {
    if (y - size < MARGIN) {
      pages.push([]);
      y = PAGE_HEIGHT - MARGIN;
    }
    y -= size * 1.35;
    pages.at(-1).push(`BT /${font} ${size} Tf ${x} ${y.toFixed(1)} Td (${pdfText(text)}) Tj ET`);
    y -= gapAfter;
  };

  for (const line of wrap(title, 18, width)) put("F2", 18, MARGIN, line);
  put("F1", 10, MARGIN, `${subject} - shared by ${author}`, 10);

  for (const block of body) {
    if (block.h) {
      y -= 6;
      for (const line of wrap(block.h, 13, width)) put("F2", 13, MARGIN, line, 2);
    } else if (block.p) {
      for (const line of wrap(block.p, 11, width)) put("F1", 11, MARGIN, line);
      y -= 6;
    } else if (block.b) {
      for (const item of block.b) {
        wrap(item, 11, width - 14).forEach((line, index) => {
          put("F1", 11, index === 0 ? MARGIN : MARGIN + 14, index === 0 ? `-   ${line}` : line);
        });
      }
      y -= 6;
    }
  }

  const objects = [];
  const add = (content) => objects.push(content) && objects.length;

  const catalog = add("");
  const pagesId = add("");
  const regular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const bold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds = pages.map((commands) => {
    const stream = commands.join("\n");
    const contents = add(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
    return add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${contents} 0 R >>`,
    );
  });

  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets = objects.map((content, index) => {
    const offset = Buffer.byteLength(out, "latin1");
    out += `${index + 1} 0 obj\n${content}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Buffer.from(out, "latin1");
}

// ---------------------------------------------------------------------------
// Planning

/** Checks the content against the app's own limits before anything is written. */
export function checkContent() {
  const problems = [];
  const topic = /^[a-z0-9][a-z0-9-]{0,29}$/;

  for (const thread of THREADS) {
    const where = `thread "${thread.key}"`;
    if (thread.title.trim().length < 5 || thread.title.trim().length > 160) problems.push(`${where}: title must be 5-160 characters`);
    if (thread.content.trim().length < 10 || thread.content.trim().length > 5000) problems.push(`${where}: content must be 10-5000 characters`);
    if (thread.topics.length < 1 || thread.topics.length > 5 || !thread.topics.every((t) => topic.test(t))) problems.push(`${where}: 1-5 topic slugs`);
    const keys = new Set();
    for (const comment of thread.comments) {
      if (comment.content.length < 1 || comment.content.length > 1500) problems.push(`${where} ${comment.key}: comment must be 1-1500 characters`);
      if (comment.parent && !keys.has(comment.parent)) problems.push(`${where} ${comment.key}: reply to an earlier comment`);
      keys.add(comment.key);
    }
    if (thread.attachment && !MATERIALS.some((m) => m.key === thread.attachment)) problems.push(`${where}: unknown attachment`);
  }

  for (const material of MATERIALS) {
    const where = `material "${material.key}"`;
    if (material.title.length > 200 || material.subject.length > 120) problems.push(`${where}: title or subject too long`);
    if (material.tags.length > 10 || material.tags.some((t) => t.length > 30)) problems.push(`${where}: up to 10 tags of 30 characters`);
    if (material.status === "rejected" && !material.reviewNote) problems.push(`${where}: a rejection needs a note`);
    if (!["published", "pending_review", "rejected"].includes(material.status)) problems.push(`${where}: unknown status`);
  }

  return problems;
}

function at(daysAgo, hoursLater = 0) {
  // Mid-morning-ish, so posts don't all land at the same minute.
  const base = Date.now() - daysAgo * 24 * HOUR - 3 * HOUR;
  return new Date(base + hoursLater * HOUR).toISOString();
}

/** Usernames -> profiles; team and admin accounts are never used as authors. */
function studentsByUsername(profiles) {
  const map = new Map();
  for (const profile of profiles) {
    const label = `${profile.full_name ?? ""} ${profile.username ?? ""}`;
    if (profile.role !== "admin" && !EXCLUDED.test(label) && profile.username) {
      map.set(profile.username, profile);
    }
  }
  return map;
}

async function existingThreads(admin, authorIds) {
  const { data, error } = await admin
    .from("forum_threads")
    .select("id, author_id, title")
    .in("author_id", authorIds);
  if (error) throw new Error(`Could not read forum threads: ${error.message}`);
  return data;
}

async function existingMaterials(admin, authorIds) {
  const { data, error } = await admin
    .from("library_materials")
    .select("id, submitted_by, title, storage_path")
    .in("submitted_by", authorIds);
  if (error) throw new Error(`Could not read library materials: ${error.message}`);
  return data;
}

const sameItem = (rows, authorField, profile, title) =>
  rows.find((row) => row[authorField] === profile.id && row.title === title);

// ---------------------------------------------------------------------------
// Writing

async function addMaterial(admin, material, author, reviewer) {
  const file = buildPdf({ ...material, author: author.full_name || author.username });
  const path = `${author.id}/${randomUUID()}-${material.fileName}`;
  const created = at(material.daysAgo);

  const upload = await admin.storage.from(LIBRARY_BUCKET).upload(path, file, {
    cacheControl: "3600",
    contentType: PDF,
    upsert: false,
  });
  if (upload.error) throw new Error(`upload failed: ${upload.error.message}`);

  // Submitted first, as a student would, so the history and audit log read
  // "submitted" then "approved" or "rejected".
  const { data: row, error } = await admin
    .from("library_materials")
    .insert({
      source_document_id: null,
      submitted_by: author.id,
      title: material.title,
      description: material.description,
      subject_name: material.subject,
      module_code: null,
      tags: material.tags,
      status: "pending_review",
      visibility_scope: "authenticated",
      storage_path: path,
      file_name: material.fileName,
      mime_type: PDF,
      size_bytes: file.length,
      created_at: created,
      updated_at: created,
    })
    .select("id")
    .single();

  if (error) {
    await admin.storage.from(LIBRARY_BUCKET).remove([path]);
    throw new Error(`insert failed: ${error.message}`);
  }

  if (material.status === "pending_review") return row.id;

  if (!reviewer) throw new Error("no administrator account found to review it");

  const reviewed = at(material.daysAgo, 5);
  const decision =
    material.status === "published"
      ? {
          status: "published",
          reviewed_by: reviewer.id,
          reviewed_at: reviewed,
          published_at: reviewed,
          review_note: null,
          view_count: material.views ?? 0,
          download_count: material.downloads ?? 0,
        }
      : {
          status: "rejected",
          reviewed_by: reviewer.id,
          reviewed_at: reviewed,
          review_note: material.reviewNote,
        };

  const { error: reviewError } = await admin.from("library_materials").update(decision).eq("id", row.id);
  if (reviewError) throw new Error(`review failed: ${reviewError.message}`);

  return row.id;
}

async function addThread(admin, thread, students, materialFiles) {
  const author = students.get(thread.author);
  const created = at(thread.daysAgo);

  const { data: row, error } = await admin
    .from("forum_threads")
    .insert({
      author_id: author.id,
      title: thread.title,
      content: thread.content,
      topics: thread.topics,
      visibility: "community",
      status: "published",
      created_at: created,
      updated_at: created,
    })
    .select("id")
    .single();
  if (error) throw new Error(`insert failed: ${error.message}`);

  if (thread.attachment) {
    const material = MATERIALS.find((m) => m.key === thread.attachment);
    const file = materialFiles.get(material.key);
    const path = `${author.id}/${row.id}/${randomUUID()}-${material.fileName}`;
    const upload = await admin.storage.from(FORUM_BUCKET).upload(path, file, {
      cacheControl: "3600",
      contentType: PDF,
      upsert: false,
    });
    if (upload.error) throw new Error(`attachment upload failed: ${upload.error.message}`);
    const { error: attachError } = await admin.from("forum_attachments").insert({
      thread_id: row.id,
      uploader_id: author.id,
      storage_path: path,
      file_name: material.fileName,
      mime_type: PDF,
      size_bytes: file.length,
      position: 0,
      created_at: created,
    });
    if (attachError) throw new Error(`attachment failed: ${attachError.message}`);
  }

  const commentIds = new Map();
  for (const comment of thread.comments) {
    const commenter = students.get(comment.author);
    if (!commenter) continue;
    const when = at(thread.daysAgo, comment.hoursLater);
    const { data: saved, error: commentError } = await admin
      .from("forum_comments")
      .insert({
        thread_id: row.id,
        author_id: commenter.id,
        parent_comment_id: comment.parent ? (commentIds.get(comment.parent) ?? null) : null,
        content: comment.content,
        status: "published",
        created_at: when,
        updated_at: when,
      })
      .select("id")
      .single();
    if (commentError) throw new Error(`comment failed: ${commentError.message}`);
    commentIds.set(comment.key, saved.id);
  }

  const voters = UPVOTERS.filter((name) => name !== thread.author && students.has(name)).slice(0, thread.upvotes);
  if (voters.length > 0) {
    const { error: voteError } = await admin.from("forum_thread_upvotes").insert(
      voters.map((name, index) => ({
        thread_id: row.id,
        user_id: students.get(name).id,
        created_at: at(thread.daysAgo, 1 + index * 0.7),
      })),
    );
    if (voteError) throw new Error(`upvotes failed: ${voteError.message}`);
  }

  return row.id;
}

/** Reports go through the app's own submit_report, signed in as the reporter. */
async function addReports(thread, threadId, students, signInAs) {
  for (const report of thread.reports ?? []) {
    const reporter = students.get(report.reporter);
    if (!reporter) continue;
    const client = await signInAs(reporter);
    try {
      const { data, error } = await client.rpc("submit_report", {
        p_target_type: "forum_thread",
        p_target_id: threadId,
        p_target_user: null,
        p_reason: report.reason,
        p_details: report.details,
      });
      const outcome = Array.isArray(data) ? data[0]?.outcome : null;
      if (error || !["reported", "duplicate"].includes(outcome ?? "")) {
        console.warn(`  report by @${report.reporter}: ${error?.message ?? outcome ?? "no result"}`);
      }
    } finally {
      await client.auth.signOut().catch(() => undefined);
    }
  }
}

async function removeSeeded(admin, students) {
  const ids = [...students.values()].map((p) => p.id);
  const threads = await existingThreads(admin, ids);
  const materials = await existingMaterials(admin, ids);

  const ourThreads = THREADS.map((t) => students.get(t.author) && sameItem(threads, "author_id", students.get(t.author), t.title)).filter(Boolean);
  const ourMaterials = MATERIALS.map((m) => students.get(m.author) && sameItem(materials, "submitted_by", students.get(m.author), m.title)).filter(Boolean);

  if (ourThreads.length > 0) {
    const threadIds = ourThreads.map((t) => t.id);
    const { data: files } = await admin.from("forum_attachments").select("storage_path").in("thread_id", threadIds);
    if (files?.length) await admin.storage.from(FORUM_BUCKET).remove(files.map((f) => f.storage_path));
    const { error: reportError } = await admin.from("reports").delete().eq("target_type", "forum_thread").in("target_id", threadIds);
    if (reportError) console.warn(`  could not delete reports: ${reportError.message}`);
    const { error } = await admin.from("forum_threads").delete().in("id", threadIds);
    if (error) throw new Error(`Could not delete threads: ${error.message}`);
  }

  if (ourMaterials.length > 0) {
    const paths = ourMaterials.map((m) => m.storage_path).filter(Boolean);
    if (paths.length) await admin.storage.from(LIBRARY_BUCKET).remove(paths);
    const { error } = await admin.from("library_materials").delete().in("id", ourMaterials.map((m) => m.id));
    if (error) throw new Error(`Could not delete materials: ${error.message}`);
  }

  console.log(`Removed ${ourThreads.length} threads (with their comments, upvotes and reports) and ${ourMaterials.length} library materials.`);
}

// ---------------------------------------------------------------------------

async function main() {
  if (existsSync(envFile)) {
    const values = parseEnv(readFileSync(envFile, "utf8").replace(/^﻿/, ""));
    for (const [key, value] of Object.entries(values)) process.env[key] ??= value;
  }

  const applying = process.argv.includes("--apply");
  const removing = process.argv.includes("--remove");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const problems = checkContent();
  if (problems.length > 0) {
    console.error(`The demo content breaks the app's rules:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }

  if (!url || !secretKey) {
    console.error(`Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (looked in ${envFile}).`);
    process.exit(1);
  }

  const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const profiles = await listProfiles(admin);
  const students = studentsByUsername(profiles);
  const reviewer = profiles
    .filter((p) => p.role === "admin")
    .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? ""))[0];

  if (removing) {
    await removeSeeded(admin, students);
    return;
  }

  const ids = [...students.values()].map((p) => p.id);
  const threads = await existingThreads(admin, ids);
  const materials = await existingMaterials(admin, ids);
  const missing = new Set();

  const materialPlan = MATERIALS.map((material) => {
    const author = students.get(material.author);
    if (!author) missing.add(material.author);
    const exists = author && sameItem(materials, "submitted_by", author, material.title);
    return { material, author, action: !author ? "no author" : exists ? "exists" : "add" };
  });

  const threadPlan = THREADS.map((thread) => {
    const author = students.get(thread.author);
    if (!author) missing.add(thread.author);
    const exists = author && sameItem(threads, "author_id", author, thread.title);
    return { thread, author, action: !author ? "no author" : exists ? "exists" : "add" };
  });

  console.log("Library materials");
  for (const { material, action } of materialPlan) {
    console.log(`  ${action.padEnd(9)} ${material.status.padEnd(14)} @${material.author.padEnd(14)} ${material.title}`);
  }
  console.log("\nForum threads");
  for (const { thread, action } of threadPlan) {
    const extra = [`${thread.comments.length} comments`, `${thread.upvotes} upvotes`];
    if (thread.attachment) extra.push("1 attachment");
    if (thread.reports?.length) extra.push(`${thread.reports.length} reports`);
    console.log(`  ${action.padEnd(9)} @${thread.author.padEnd(14)} ${thread.title}  (${extra.join(", ")})`);
  }

  console.log(`\nReviewer for library decisions: ${reviewer ? `${reviewer.full_name} @${reviewer.username}` : "none found"}`);
  if (missing.size > 0) console.log(`Not found in this project (their items are skipped): ${[...missing].join(", ")}`);
  if (!publishableKey) console.log("Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to send the demo reports as students.");

  if (!applying) {
    console.log("\nNothing changed. Run again with --apply to add the items marked \"add\".");
    return;
  }

  const signInAs = publishableKey ? studentSessions({ url, publishableKey, admin }) : null;
  const materialFiles = new Map(
    MATERIALS.map((m) => [m.key, buildPdf({ ...m, author: students.get(m.author)?.full_name || m.author })]),
  );
  let failed = 0;

  for (const step of materialPlan.filter((s) => s.action === "add")) {
    try {
      await addMaterial(admin, step.material, step.author, reviewer);
    } catch (error) {
      failed += 1;
      console.error(`FAILED material "${step.material.title}": ${error.message}`);
    }
  }

  for (const step of threadPlan.filter((s) => s.action === "add")) {
    try {
      const threadId = await addThread(admin, step.thread, students, materialFiles);
      if (signInAs) await addReports(step.thread, threadId, students, signInAs);
    } catch (error) {
      failed += 1;
      console.error(`FAILED thread "${step.thread.title}": ${error.message}`);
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

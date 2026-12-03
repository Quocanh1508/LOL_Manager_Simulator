#!/usr/bin/env node
/**
 * LOL Manager Simulator — Auto Patch Notes & Main Menu Live Feed Updater
 *
 * Hỗ trợ 2 chế độ:
 * 1) Tự động sau khi chạy sync-rosters.mjs (GitHub Actions mỗi ngày):
 *    node scripts/update-patchnotes.mjs --from-sync=scripts/.sync-report.json
 *
 * 2) Tự động tổng hợp từ lịch sử Git commits (hoặc truyền thủ công qua CLI):
 *    node scripts/update-patchnotes.mjs [--ver=2.1] [--title="..."] [--summary="..."] [--item="..."] [--fix="..."] [--dry-run]
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PATCH_FILE = path.join(ROOT, "js/data/patchnotesdados.js");

const MAX_AUTO_ENTRIES = 15;
const VER_RE = /^[0-9.]{1,8}$/;

function parseArgs(argv) {
  const args = {
    fromSync: null,
    ver: null,
    title: null,
    summary: null,
    since: null,
    items: [],
    fixes: [],
    dryRun: false,
    force: false,
  };
  for (const a of argv) {
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--force") args.force = true;
    else if (a.startsWith("--from-sync=")) args.fromSync = a.slice("--from-sync=".length).trim();
    else if (a.startsWith("--ver=")) args.ver = a.slice("--ver=".length).trim();
    else if (a.startsWith("--title=")) args.title = a.slice("--title=".length).trim();
    else if (a.startsWith("--summary=")) args.summary = a.slice("--summary=".length).trim();
    else if (a.startsWith("--since=")) args.since = a.slice("--since=".length).trim();
    else if (a.startsWith("--item=")) args.items.push(a.slice("--item=".length).trim());
    else if (a.startsWith("--fix=")) args.fixes.push(a.slice("--fix=".length).trim());
  }
  return args;
}

function loadPatchData(filePath = PATCH_FILE) {
  const src = fs.readFileSync(filePath, "utf8");
  const ctx = vm.createContext({ Object });
  vm.runInContext(
    `${src};this.V = typeof PN_VERSOES !== "undefined" ? PN_VERSOES : []; this.L = typeof PN_LIVE_UPDATE !== "undefined" ? PN_LIVE_UPDATE : null;`,
    ctx,
    { filename: "patchnotesdados.js" }
  );
  return {
    versions: JSON.parse(JSON.stringify(ctx.V || [])),
    live: ctx.L ? JSON.parse(JSON.stringify(ctx.L)) : null,
  };
}

function formatDateParts(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  const yyyy = String(d.getUTCFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return { yyyy, yy, mm, dd, ddmmyyyy: `${dd}/${mm}/${yyyy}`, ddmm: `${dd}/${mm}`, verDate: `${yy}.${mm}.${dd}` };
}

function shortHash(obj) {
  return crypto.createHash("sha1").update(JSON.stringify(obj)).digest("hex").slice(0, 8);
}

function hasRosterGitDiff() {
  try {
    const out = execSync(
      "git status --porcelain js/data/teams.js js/data/freeagents.js js/data/potencial.js js/data/estilo.js",
      { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    return out.length > 0;
  } catch {
    return true;
  }
}

function nextReleaseVersion(versions) {
  const manual = versions.find((e) => !e.auto && /^[0-9]+\.[0-9]+(\.[0-9]+)?$/.test(e.v));
  if (!manual) return "2.1";
  const parts = manual.v.split(".").map((n) => parseInt(n, 10) || 0);
  if (parts.length === 2) {
    parts[1] += 1;
  } else {
    parts[parts.length - 1] += 1;
  }
  const cand = parts.join(".");
  return VER_RE.test(cand) ? cand : manual.v;
}

function buildSyncUpdate(reportPath, existing, opts) {
  const abs = path.resolve(ROOT, reportPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Không tìm thấy file báo cáo sync: ${abs}`);
  }
  const rep = JSON.parse(fs.readFileSync(abs, "utf8"));
  const transfers = Array.isArray(rep.transfers) ? rep.transfers : [];
  const ovrChanges = Array.isArray(rep.ovrChanges) ? rep.ovrChanges : [];
  const fa = Array.isArray(rep.displacedToFA) ? rep.displacedToFA : [];

  const totalChanges = transfers.length + ovrChanges.length + fa.length;
  if (!opts.force && (totalChanges === 0 || !hasRosterGitDiff())) {
    return null;
  }

  const dt = formatDateParts(rep.generatedAt);
  const ver = opts.ver || dt.verDate;
  if (!VER_RE.test(ver)) {
    throw new Error(`Mã phiên bản "${ver}" không hợp lệ (tối đa 8 ký tự số và dấu chấm).`);
  }

  const secoes = [];
  if (transfers.length > 0) {
    const items = transfers.slice(0, 15).map(
      (t) => `[${t.region}] ${t.team} (${t.lane}): +${t.in} (từ ${t.from}) — OVR ${t.over} / POT ${t.pot}`
    );
    if (transfers.length > 15) {
      items.push(`... và ${transfers.length - 15} thương vụ chuyển nhượng khác.`);
    }
    secoes.push({ t: "Chuyển nhượng & Đội hình", ico: false, itens: items });
  }

  if (ovrChanges.length > 0) {
    const sortedOvr = [...ovrChanges].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const items = sortedOvr.slice(0, 12).map((c) => {
      const sign = c.delta > 0 ? "+" : "";
      return `[${c.region}] ${c.team} ${c.name} (${c.lane}): OVR ${c.oldOver} → ${c.newOver} (${sign}${c.delta})`;
    });
    if (sortedOvr.length > 12) {
      items.push(`... và ${sortedOvr.length - 12} điều chỉnh chỉ số khác.`);
    }
    secoes.push({ t: "Cập nhật phong độ (OVR)", ico: false, itens: items });
  }

  if (fa.length > 0) {
    const sample = fa
      .slice(0, 12)
      .map((d) => `${d.name} (${d.fromTeam})`)
      .join(", ");
    secoes.push({
      t: "Thị trường tự do (Free Agents)",
      ico: false,
      itens: [
        `Bổ sung ${fa.length} tuyển thủ rời đội vào danh sách Free Agents: ${sample}${fa.length > 12 ? "..." : "."}`,
      ],
    });
  }

  if (!secoes.length) {
    secoes.push({
      t: "Đồng bộ dữ liệu",
      ico: false,
      itens: ["Cập nhật chỉ số phong cách thi đấu (PLAYER_STYLE) từ thống kê trận đấu mới nhất."],
    });
  }

  // Highlights ngắn gọn cho banner Main Menu
  const hl = [];
  for (const t of transfers.slice(0, 3)) hl.push(`${t.team} +${t.in}`);
  if (hl.length < 3) {
    for (const c of ovrChanges.slice(0, 3 - hl.length)) {
      hl.push(`${c.name} ${c.delta > 0 ? "+" : ""}${c.delta} OVR`);
    }
  }
  const hlTxt = hl.length ? ` (${hl.join(" · ")})` : "";

  const partsVi = [];
  const partsEn = [];
  const partsZh = [];
  const partsPt = [];
  if (transfers.length) {
    partsVi.push(`${transfers.length} chuyển nhượng`);
    partsEn.push(`${transfers.length} transfers`);
    partsZh.push(`${transfers.length} 笔转会`);
    partsPt.push(`${transfers.length} transferências`);
  }
  if (ovrChanges.length) {
    partsVi.push(`${ovrChanges.length} biến động OVR`);
    partsEn.push(`${ovrChanges.length} OVR updates`);
    partsZh.push(`${ovrChanges.length} 项能力值调整`);
    partsPt.push(`${ovrChanges.length} ajustes de OVR`);
  }
  if (fa.length) {
    partsVi.push(`${fa.length} Free Agents`);
    partsEn.push(`${fa.length} Free Agents`);
    partsZh.push(`${fa.length} 名自由人`);
    partsPt.push(`${fa.length} Free Agents`);
  }
  if (!partsVi.length) {
    partsVi.push("cập nhật phong cách thi đấu");
    partsEn.push("playstyle profile updates");
    partsZh.push("选手风格数据更新");
    partsPt.push("perfis de estilo atualizados");
  }

  const resumo = opts.summary || `Đồng bộ giải đấu (${dt.ddmmyyyy}): ${partsVi.join(", ")}${hlTxt}.`;
  const entry = {
    v: ver,
    auto: 1,
    titulo: opts.title || `Cập nhật Roster ${dt.ddmmyyyy}`,
    resumo,
    contrib: [],
    secoes,
  };

  const stamp = shortHash({ ver, transfers: transfers.map((t) => `${t.team}:${t.in}`), ovr: ovrChanges.map((c) => `${c.name}:${c.newOver}`) });
  const live = {
    id: `sync-${dt.yyyy}${dt.mm}${dt.dd}-${stamp}`,
    v: ver,
    date: dt.ddmmyyyy,
    kind: "roster",
    msg: {
      vi: `Cập nhật dữ liệu hằng ngày (${dt.ddmm}): ${partsVi.join(", ")}${hlTxt}.`,
      en: `Daily Roster Update (${dt.ddmm}): ${partsEn.join(", ")}${hlTxt}.`,
      zh: `每日阵容更新 (${dt.ddmm})：${partsZh.join("，")}${hlTxt}。`,
      pt: `Atualização diária de elencos (${dt.ddmm}): ${partsPt.join(", ")}${hlTxt}.`,
    },
  };

  // Gộp vào danh sách: nếu cùng version v thì ghi đè, và giới hạn số bản auto-sync tối đa MAX_AUTO_ENTRIES
  const filtered = existing.versions.filter((e) => e.v !== ver);
  const merged = [entry, ...filtered];
  let autoSeen = 0;
  const pruned = merged.filter((e) => {
    if (!e.auto) return true;
    autoSeen += 1;
    return autoSeen <= MAX_AUTO_ENTRIES;
  });

  return { versions: pruned, live, entry };
}

function collectGitCommits(sinceRef) {
  try {
    let range = sinceRef;
    if (!range) {
      const lastTouch = execSync("git log -n 1 --format=%H -- js/data/patchnotesdados.js", {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      range = lastTouch ? `${lastTouch}..HEAD` : "-n 10";
    }
    const cmd = range.startsWith("-n ")
      ? `git log ${range} --pretty=format:%s`
      : `git log ${range} --pretty=format:%s`;
    const raw = execSync(cmd, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return raw ? raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function buildReleaseUpdate(existing, opts) {
  const dt = formatDateParts();
  const ver = opts.ver || nextReleaseVersion(existing.versions);
  if (!VER_RE.test(ver)) {
    throw new Error(`Mã phiên bản "${ver}" không hợp lệ (tối đa 8 ký tự số và dấu chấm).`);
  }

  const feats = [...opts.items];
  const fixes = [...opts.fixes];

  if (!feats.length && !fixes.length) {
    const commits = collectGitCommits(opts.since);
    for (const c of commits) {
      if (/^chore\(patchnotes\):/i.test(c)) continue;
      const clean = c.replace(/^[a-z]+(?:\([^)]+\))?!?:\s*/i, "").trim();
      if (!clean) continue;
      const sentence = clean.charAt(0).toUpperCase() + clean.slice(1) + (/[.!?]$/.test(clean) ? "" : ".");
      if (/^(fix|bug|hotfix)/i.test(c)) fixes.push(sentence);
      else feats.push(sentence);
    }
  }

  if (!feats.length && !fixes.length) {
    return null;
  }

  const secoes = [];
  if (feats.length) secoes.push({ t: "Tính năng & Cải tiến", ico: false, itens: feats });
  if (fixes.length) secoes.push({ t: "Sửa lỗi & Tối ưu", ico: true, itens: fixes });

  const resumo =
    opts.summary ||
    [feats[0], fixes[0]]
      .filter(Boolean)
      .join(" ")
      .slice(0, 160);

  const entry = {
    v: ver,
    titulo: opts.title || `LOL Manager Simulator ${ver}`,
    resumo,
    contrib: [],
    secoes,
  };

  const stamp = shortHash({ ver, secoes });
  const totalItems = feats.length + fixes.length;
  const live = {
    id: `rel-${ver}-${stamp}`,
    v: ver,
    date: dt.ddmmyyyy,
    kind: "release",
    msg: {
      vi: `Bản cập nhật v${ver} (${dt.ddmm}): ${resumo}`,
      en: `Update v${ver} (${dt.ddmm}): ${ totalItems } new improvements & fixes available in Patch Notes.`,
      zh: `版本更新 v${ver} (${dt.ddmm})：包含 ${ totalItems } 项新功能与优化，点击查看更新日志。`,
      pt: `Atualização v${ver} (${dt.ddmm}): ${ totalItems } novidades e correções nas Notas de atualização.`,
    },
  };

  const filtered = existing.versions.filter((e) => e.v !== ver);
  return { versions: [entry, ...filtered], live, entry };
}

function serializePatchData(versions, live) {
  const js =
    `const PN_VERSOES=Object.freeze(${JSON.stringify(versions)}),` +
    `PN_LIVE_UPDATE=${live ? `Object.freeze(${JSON.stringify(live)})` : "null"};`;
  new vm.Script(js, { filename: "js/data/patchnotesdados.js" });
  return js;
}

export function runUpdatePatchnotes(argv = process.argv.slice(2), patchFile = PATCH_FILE) {
  const opts = parseArgs(argv);
  const existing = loadPatchData(patchFile);
  const result = opts.fromSync
    ? buildSyncUpdate(opts.fromSync, existing, opts)
    : buildReleaseUpdate(existing, opts);

  if (!result) {
    console.log("[PatchNotes] Không có thay đổi mới cần ghi vào patchnotesdados.js.");
    return { updated: false };
  }

  const js = serializePatchData(result.versions, result.live);
  if (opts.dryRun) {
    console.log(`[PatchNotes DRY-RUN] Sẽ tạo bản cập nhật ${result.entry.v}: ${result.entry.titulo}`);
    console.log(`  Tóm tắt: ${result.entry.resumo}`);
    console.log(`  Banner VI: ${result.live.msg.vi}`);
    return { updated: false, preview: result };
  }

  fs.writeFileSync(patchFile, js, "utf8");
  console.log(`[PatchNotes OK] Đã cập nhật js/data/patchnotesdados.js -> phiên bản ${result.entry.v} (${result.live.id})`);
  return { updated: true, result };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runUpdatePatchnotes();
  } catch (err) {
    console.error("[PatchNotes LỖI]:", err.message);
    process.exit(1);
  }
}

#!/usr/bin/env node
/**
 * LOL Manager Simulator — Auto Roster & OVR Sync CLI
 * Nguồn dữ liệu: Leaguepedia Cargo API (Players + ScoreboardPlayers)
 *
 * Cách dùng:
 *   node scripts/sync-rosters.mjs --dry-run
 *   node scripts/sync-rosters.mjs --dry-run --region=KR,VN
 *   node scripts/sync-rosters.mjs --apply
 *   node scripts/sync-rosters.mjs --apply --region=KR --since=2025-01-01
 *   node scripts/sync-rosters.mjs --style-only   (chỉ ghi js/data/estilo.js, dùng cache dù đã cũ)
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LANES = ["Top", "Jungle", "Mid", "ADC", "Support"];
const ROLE_TO_LANE = {
  Top: "Top",
  Jungle: "Jungle",
  Mid: "Mid",
  Bot: "ADC",
  ADC: "ADC",
  Support: "Support",
};

const API_URL = "https://lol.fandom.com/api.php";
const USER_AGENT = "LOLManagerSimulator-RosterSync/1.0 (https://github.com/)";

// --- CLI args ---
function parseArgs(argv) {
  const args = {
    apply: false,
    fresh: false,
    regions: null,
    since: null,
    report: null,
    quiet: false,
    styleOnly: false,
  };
  for (const a of argv) {
    if (a === "--apply") args.apply = true;
    else if (a === "--style-only") args.styleOnly = true;
    else if (a === "--dry-run") args.apply = false;
    else if (a === "--fresh") args.fresh = true;
    else if (a === "--quiet") args.quiet = true;
    else if (a.startsWith("--region=")) {
      args.regions = a
        .slice("--region=".length)
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
    } else if (a.startsWith("--since=")) {
      const d = a.slice("--since=".length).trim();
      args.since = d.length === 10 ? `${d} 00:00:00` : d;
    } else if (a.startsWith("--report=")) {
      args.report = a.slice("--report=".length).trim();
    }
  }
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normKey = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function stripDisambig(name) {
  return String(name || "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
}

function calcAge(birthdate, refYear = new Date().getFullYear()) {
  if (!birthdate || typeof birthdate !== "string") return 22;
  const m = birthdate.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/);
  if (!m) return 22;
  const y = parseInt(m[1], 10);
  if (!Number.isFinite(y) || y < 1980 || y > refYear - 14) return 22;
  return clamp(refYear - y, 16, 36);
}

// Khớp công thức plBase() trong js/career/progress.js
const PL_ROOM = [10, 8.5, 7, 5.5, 4, 3, 2, 1];
function plBase(over, age) {
  const e = clamp(Number(over) || 75, 0, 100);
  const r = Math.floor(clamp(Number(age) || 22, 14, 60));
  const t = r <= 18 ? PL_ROOM[0] : r <= 25 ? PL_ROOM[r - 18] : 0;
  return Math.round(Math.min(99, e + t * Math.min(1, Math.max(0.2, (100 - e) / 18))));
}

function escapeSql(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function cargoQuery(params, retries = 4) {
  const url = new URL(API_URL);
  url.searchParams.set("action", "cargoquery");
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          await sleep(3000 * attempt);
          continue;
        }
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) {
        const info = json.error.info || JSON.stringify(json.error);
        if (/rate limit/i.test(info) && attempt < retries) {
          const waitMs = 4000 * attempt;
          console.log(`   (Đang chờ ${waitMs / 1000}s do Leaguepedia rate limit, thử lại lần ${attempt + 1}/${retries}...)`);
          await sleep(waitMs);
          continue;
        }
        throw new Error(`Cargo error: ${info}`);
      }
      return (json.cargoquery || []).map((row) => row.title);
    } catch (err) {
      if (attempt >= retries) throw err;
      await sleep(2500 * attempt);
    }
  }
  return [];
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// --- Load existing game data ---
function loadGameData() {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data/teams.js"), "utf8"), ctx, { filename: "teams.js" });
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data/freeagents.js"), "utf8"), ctx, { filename: "freeagents.js" });
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data/potencial.js"), "utf8"), ctx, { filename: "potencial.js" });
  return vm.runInContext("({ REGIONS, TEAMS_BY_REGION, FREE_AGENTS, PLAYER_POT })", ctx);
}

// --- Role-weighted performance score ---
function perfScore(lane, st) {
  const g = Math.max(1, st.games);
  const wr = st.wins / g;
  const kda = (st.avgK + st.avgA) / Math.max(1.0, st.avgD);
  const cs = st.avgCS / 300;
  const gold = st.avgGold / 13000;
  const dmg = st.avgDmg / 20000;
  const ast = st.avgA / 10;

  switch (lane) {
    case "Top":
      return 0.34 * wr + 0.24 * (kda / 4) + 0.14 * cs + 0.14 * gold + 0.14 * dmg;
    case "Jungle":
      return 0.38 * wr + 0.30 * (kda / 4.5) + 0.16 * ast + 0.16 * gold;
    case "Mid":
      return 0.34 * wr + 0.24 * (kda / 4.5) + 0.14 * cs + 0.12 * gold + 0.16 * dmg;
    case "ADC":
      return 0.32 * wr + 0.24 * (kda / 4.5) + 0.16 * cs + 0.14 * gold + 0.14 * dmg;
    case "Support":
      return 0.42 * wr + 0.32 * (kda / 4.5) + 0.26 * ast;
    default:
      return 0.4 * wr + 0.3 * (kda / 4) + 0.3 * gold;
  }
}

// --- Play style offsets (js/data/estilo.js) ---
// Thứ tự phải khớp PS_KEYS trong js/data/stats.js.
const STYLE_KEYS = ["lanePhase", "teamfight", "mapa", "farming", "conhecimento", "mecanica", "decisao", "visao", "consistencia"];
const STYLE_MIX = {
  lanePhase: { k: 0.6, cs: 0.4 },
  teamfight: { dmg: 0.6, a: 0.4 },
  mapa: { a: 0.6, wr: 0.4 },
  farming: { cs: 0.8, gold: 0.2 },
  conhecimento: { wr: 1 },
  mecanica: { dmg: 0.5, k: 0.5 },
  decisao: { d: 0.6, wr: 0.4 },
  visao: { a: 0.5, d: 0.5 },
  consistencia: { d: 1 },
};
const STYLE_SCALE = 4;
const STYLE_MAX = 6;
const STYLE_MIN_GAMES = 5;

// Độ lệch quanh OVR theo z-score trong cùng lane (K/D/A, CS, vàng, sát thương, tỉ lệ thắng).
// Trả về { name: [9 số nguyên, trung bình 0] }.
function computeStyles(wikiPlayersByTeam, statsByLink) {
  const nameOf = new Map();
  for (const list of wikiPlayersByTeam.values()) for (const p of list) nameOf.set(p.link, p.name);
  const best = new Map(); // name -> {lane, st}
  for (const [key, st] of statsByLink.entries()) {
    const i = key.lastIndexOf("|");
    const name = nameOf.get(key.slice(0, i));
    if (!name || st.games < STYLE_MIN_GAMES) continue;
    const prev = best.get(name);
    if (!prev || st.games > prev.st.games) best.set(name, { lane: key.slice(i + 1), st });
  }
  const feats = (st) => ({
    k: st.avgK,
    d: -st.avgD,
    a: st.avgA,
    cs: st.avgCS,
    gold: st.avgGold,
    dmg: st.avgDmg,
    wr: st.wins / Math.max(1, st.games),
  });
  const byLane = new Map();
  for (const [name, v] of best.entries()) {
    const arr = byLane.get(v.lane) || [];
    arr.push({ name, f: feats(v.st), g: v.st.games });
    byLane.set(v.lane, arr);
  }
  const out = {};
  for (const arr of byLane.values()) {
    if (arr.length < 4) continue;
    const norm = {};
    for (const f of Object.keys(arr[0].f)) {
      const xs = arr.map((x) => x.f[f]);
      const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
      const std = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length) || 1;
      norm[f] = { mean, std };
    }
    for (const x of arr) {
      const shrink = x.g / (x.g + 20);
      const raw = STYLE_KEYS.map((k) => {
        let z = 0;
        for (const [f, w] of Object.entries(STYLE_MIX[k])) z += w * ((x.f[f] - norm[f].mean) / norm[f].std);
        return z * STYLE_SCALE * shrink;
      });
      const m = raw.reduce((s, v) => s + v, 0) / raw.length;
      out[x.name] = raw.map((v) => Math.round(clamp(v - m, -STYLE_MAX, STYLE_MAX)));
    }
  }
  return out;
}

function writeStyles(styles) {
  // Gộp với file cũ để chạy theo từng khu vực (--region) không xoá dữ liệu khu vực khác.
  const file = path.join(ROOT, "js/data/estilo.js");
  let old = {};
  if (fs.existsSync(file)) {
    try {
      old = vm.runInNewContext(fs.readFileSync(file, "utf8") + ";PLAYER_STYLE");
    } catch {}
  }
  const all = { ...old, ...styles };
  const sorted = Object.fromEntries(Object.keys(all).sort().map((k) => [k, all[k]]));
  const js = `const PLAYER_STYLE=Object.freeze(${JSON.stringify(sorted)});`;
  new vm.Script(js, { filename: "js/data/estilo.js" });
  fs.writeFileSync(path.join(ROOT, "js/data/estilo.js"), js, "utf8");
  console.log(`[OK] Đã ghi phong cách thi đấu của ${Object.keys(sorted).length} tuyển thủ vào js/data/estilo.js`);
}

function resolveNat(country, region, config, fallbackNat) {
  if (country && config.countryMap[country]) {
    const code = config.countryMap[country];
    // Nếu là tuyển thủ châu Á trong giải LCP (VN), giữ nguyên mã gốc (kr, tw, jp, vn...)
    return code;
  }
  return fallbackNat || (region === "EUW" ? "eu" : region === "NA" ? "us" : region.toLowerCase());
}

function isImportPlayer(nat, region, config) {
  const locals = config.regionLocalNats[region] || [];
  const parts = String(nat || "")
    .toLowerCase()
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return false;
  return !parts.some((p) => locals.includes(p));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, "roster-config.json"), "utf8"));
  const statsSince = args.since || config.statsSince || "2025-01-01 00:00:00";
  const blendOld = typeof config.blendOldWeight === "number" ? config.blendOldWeight : 0.55;

  const game = loadGameData();
  const targetRegions = args.regions
    ? game.REGIONS.map((r) => r.id).filter((id) => args.regions.includes(id))
    : game.REGIONS.map((r) => r.id);

  if (!targetRegions.length) {
    console.error("Không tìm thấy khu vực hợp lệ. Các khu vực hỗ trợ:", game.REGIONS.map((r) => r.id).join(", "));
    process.exit(1);
  }

  console.log(`\n=== LOL Manager Simulator — Auto Roster Sync (${args.apply ? "APPLY" : "DRY-RUN"}) ===`);
  console.log(`Khu vực: ${targetRegions.join(", ")} | Thống kê từ: ${statsSince}\n`);

  // Index existing players by normalized name
  const existingByName = new Map();
  for (const reg of Object.keys(game.TEAMS_BY_REGION)) {
    for (const team of game.TEAMS_BY_REGION[reg]) {
      const potMap = game.PLAYER_POT[team.id] || {};
      for (const p of team.players) {
        const k = normKey(p.name);
        existingByName.set(k, {
          ...p,
          teamId: team.id,
          teamName: team.name,
          region: reg,
          pot: potMap[p.name] || plBase(p.over, p.age),
        });
      }
    }
  }
  for (const fa of game.FREE_AGENTS) {
    const k = normKey(fa.name);
    if (!existingByName.has(k)) {
      existingByName.set(k, { ...fa, teamId: null, teamName: "Free Agent", region: null });
    }
  }

  // Collect target teams & wiki candidate names
  const targetTeams = [];
  const allWikiNames = new Set();
  for (const reg of targetRegions) {
    for (const team of game.TEAMS_BY_REGION[reg] || []) {
      const candidates = config.leaguepediaTeamMap[team.id] || [team.name];
      targetTeams.push({ reg, team, candidates });
      for (const c of candidates) allWikiNames.add(c);
    }
  }

  // Cache helpers (TTL 6h)
  const cachePath = path.join(__dirname, ".roster-cache.json");
  const cacheKey = `${targetRegions.join(",")}|${statsSince}`;
  let wikiPlayersByTeam = new Map();
  let statsByLink = new Map();
  let usedCache = false;

  if (!args.fresh && fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, "utf8"));
      if (cached.key === cacheKey && (args.styleOnly || Date.now() - cached.ts < 6 * 3600 * 1000)) {
        wikiPlayersByTeam = new Map(cached.wikiPlayersByTeam);
        statsByLink = new Map(cached.statsByLink);
        usedCache = true;
        console.log(`[Cache] Dùng lại dữ liệu Leaguepedia vừa tải (${Math.round((Date.now() - cached.ts) / 60000)} phút trước; thêm --fresh để tải mới).`);
      }
    } catch {}
  }

  if (!usedCache) {
    // 1. Fetch active players from Leaguepedia Players table (large batches to avoid rate limits)
    const wikiBatches = chunk([...allWikiNames], 30);
    console.log(`[1/3] Đang tải danh sách tuyển thủ từ Leaguepedia (${targetTeams.length} đội, ${wikiBatches.length} đợt)...`);

    for (let b = 0; b < wikiBatches.length; b++) {
      const batch = wikiBatches[b];
      const inList = batch.map((n) => `"${escapeSql(n)}"`).join(",");
      const rows = await cargoQuery({
        tables: "Players",
        fields: "Player,ID,Team,Role,Country,Birthdate,IsRetired,IsSubstitute",
        where: `Team IN (${inList}) AND Role IN ("Top","Jungle","Mid","Bot","Support") AND (IsRetired="0" OR IsRetired IS NULL) AND (IsSubstitute="0" OR IsSubstitute IS NULL)`,
        limit: 500,
      });
      for (const r of rows) {
        if (!r.Team || !r.Player || !ROLE_TO_LANE[r.Role]) continue;
        const tk = r.Team.toLowerCase();
        const list = wikiPlayersByTeam.get(tk) || [];
        list.push({
          link: r.Player,
          name: stripDisambig(r.ID || r.Player),
          team: r.Team,
          lane: ROLE_TO_LANE[r.Role],
          wikiRole: r.Role,
          country: r.Country || "",
          birthdate: r.Birthdate || "",
        });
        wikiPlayersByTeam.set(tk, list);
      }
      if (b < wikiBatches.length - 1) await sleep(1500);
    }

    // Collect unique links for stats query
    const allLinks = new Set();
    for (const list of wikiPlayersByTeam.values()) {
      for (const p of list) allLinks.add(p.link);
    }

    // 2. Fetch aggregated stats from ScoreboardPlayers
    const linkBatches = chunk([...allLinks], 85);
    console.log(`[2/3] Đang tải chỉ số thi đấu cho ${allLinks.size} tuyển thủ (${linkBatches.length} đợt)...`);

    for (let b = 0; b < linkBatches.length; b++) {
      const batch = linkBatches[b];
      const inList = batch.map((n) => `"${escapeSql(n)}"`).join(",");
      const rows = await cargoQuery({
        tables: "ScoreboardPlayers",
        fields:
          'Link=Player,Role,COUNT(*)=Games,AVG(Kills)=AvgK,AVG(Deaths)=AvgD,AVG(Assists)=AvgA,AVG(CS)=AvgCS,AVG(Gold)=AvgGold,AVG(DamageToChampions)=AvgDmg,SUM(CASE WHEN PlayerWin="Yes" THEN 1 ELSE 0 END)=Wins',
        where: `Link IN (${inList}) AND DateTime_UTC >= "${escapeSql(statsSince)}"`,
        group_by: "Link,Role",
        limit: 500,
      });
      for (const r of rows) {
        const lane = ROLE_TO_LANE[r.Role];
        if (!r.Player || !lane) continue;
        const games = parseInt(r.Games, 10) || 0;
        if (games <= 0) continue;
        const st = {
          games,
          wins: parseInt(r.Wins, 10) || 0,
          avgK: parseFloat(r.AvgK) || 0,
          avgD: parseFloat(r.AvgD) || 1,
          avgA: parseFloat(r.AvgA) || 0,
          avgCS: parseFloat(r.AvgCS) || 0,
          avgGold: parseFloat(r.AvgGold) || 0,
          avgDmg: parseFloat(r.AvgDmg) || 0,
        };
        const key = `${r.Player}|${lane}`;
        const prev = statsByLink.get(key);
        if (!prev || st.games > prev.games) statsByLink.set(key, st);
      }
      if (b < linkBatches.length - 1) await sleep(1500);
    }

    try {
      fs.writeFileSync(
        cachePath,
        JSON.stringify({
          key: cacheKey,
          ts: Date.now(),
          wikiPlayersByTeam: [...wikiPlayersByTeam.entries()],
          statsByLink: [...statsByLink.entries()],
        }),
        "utf8"
      );
    } catch {}
  }

  const styles = computeStyles(wikiPlayersByTeam, statsByLink);
  if (args.styleOnly) {
    writeStyles(styles);
    return;
  }

  // 3. Match 5 starters per team & compute role-normalized scores
  console.log(`[3/3] Đang tổng hợp đội hình và tính Hybrid OVR/POT...\n`);

  const selectedEntries = []; // for Z-score normalization
  const teamPlans = [];
  const unmatchedTeams = [];
  const placedNames = new Set();

  // Normalize cache keys to lowercase for case-insensitive team matching
  const wikiByLower = new Map();
  for (const [k, v] of wikiPlayersByTeam.entries()) {
    const lk = k.toLowerCase();
    wikiByLower.set(lk, (wikiByLower.get(lk) || []).concat(v));
  }

  for (const { reg, team, candidates } of targetTeams) {
    let matchedWiki = null;
    let pool = [];
    for (const c of candidates) {
      const rows = wikiByLower.get(c.toLowerCase());
      if (rows && rows.length) {
        matchedWiki = rows[0].team || c;
        pool = rows;
        break;
      }
    }

    if (!matchedWiki) {
      unmatchedTeams.push({ reg, id: team.id, name: team.name, tried: candidates });
      // Giữ nguyên đội hình cũ
      for (const p of team.players) placedNames.add(normKey(p.name));
      teamPlans.push({ reg, team, matchedWiki: null, starters: team.players, changes: [] });
      continue;
    }

    const oldByLane = new Map();
    for (const p of team.players) oldByLane.set(p.lane, p);

    const chosen = [];
    for (const lane of LANES) {
      const cands = pool.filter((p) => p.lane === lane);
      if (!cands.length) {
        const fb = oldByLane.get(lane);
        if (fb) {
          chosen.push({ fallback: true, player: { ...fb }, lane });
          placedNames.add(normKey(fb.name));
        }
        continue;
      }
      // Nếu có >1 người cùng lane, ưu tiên người có nhiều trận nhất (hoặc trùng tên starter cũ)
      cands.sort((a, b) => {
        const sa = statsByLink.get(`${a.link}|${lane}`)?.games || 0;
        const sb = statsByLink.get(`${b.link}|${lane}`)?.games || 0;
        if (sb !== sa) return sb - sa;
        const oa = oldByLane.get(lane) && normKey(oldByLane.get(lane).name) === normKey(a.name) ? 1 : 0;
        const ob = oldByLane.get(lane) && normKey(oldByLane.get(lane).name) === normKey(b.name) ? 1 : 0;
        return ob - oa;
      });
      const pick = cands[0];
      const st = statsByLink.get(`${pick.link}|${lane}`) || null;
      const entry = {
        fallback: false,
        reg,
        teamId: team.id,
        lane,
        pick,
        stats: st,
        rawScore: st ? perfScore(lane, st) : null,
      };
      chosen.push(entry);
      if (entry.rawScore !== null) selectedEntries.push(entry);
      placedNames.add(normKey(pick.name));
    }

    teamPlans.push({ reg, team, matchedWiki, chosen });
  }

  // Compute mean & std per (reg, lane) and fallback per (lane)
  function buildStatsMap(entries, keyFn) {
    const groups = new Map();
    for (const e of entries) {
      const k = keyFn(e);
      const arr = groups.get(k) || [];
      arr.push(e.rawScore);
      groups.set(k, arr);
    }
    const out = new Map();
    for (const [k, arr] of groups.entries()) {
      const mean = arr.reduce((s, x) => s + x, 0) / arr.length;
      const variance = arr.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, arr.length);
      out.set(k, { n: arr.length, mean, std: Math.max(0.03, Math.sqrt(variance)) });
    }
    return out;
  }

  const byRegLane = buildStatsMap(selectedEntries, (e) => `${e.reg}|${e.lane}`);
  const byLane = buildStatsMap(selectedEntries, (e) => e.lane);

  // Finalize players & collect diffs
  const newTeamsByRegion = JSON.parse(JSON.stringify(game.TEAMS_BY_REGION));
  const newPlayerPot = JSON.parse(JSON.stringify(game.PLAYER_POT));
  const report = {
    generatedAt: new Date().toISOString(),
    regions: targetRegions,
    matchedCount: 0,
    unmatchedTeams,
    transfers: [],
    ovrChanges: [],
    displacedToFA: [],
  };

  for (const plan of teamPlans) {
    if (!plan.matchedWiki) continue;
    report.matchedCount++;

    const oldStarters = plan.team.players;
    const oldSet = new Map(oldStarters.map((p) => [normKey(p.name), p]));
    const newStarters = [];

    for (const item of plan.chosen) {
      if (item.fallback) {
        newStarters.push(item.player);
        continue;
      }

      const { reg, teamId, lane, pick, stats, rawScore } = item;
      const oldRec = existingByName.get(normKey(pick.name)) || null;
      const age = pick.birthdate ? calcAge(pick.birthdate) : oldRec ? oldRec.age : 21;
      const nat = resolveNat(pick.country, reg, config, oldRec?.nat);
      const isImport = isImportPlayer(nat, reg, config);
      const anchor = config.regionAnchors[reg] || 80;

      // Compute performance-based OVR
      let perfOvr = anchor;
      if (stats && rawScore !== null) {
        const grp =
          byRegLane.get(`${reg}|${lane}`)?.n >= 4
            ? byRegLane.get(`${reg}|${lane}`)
            : byLane.get(lane) || { mean: rawScore, std: 0.1 };
        const z = (rawScore - grp.mean) / grp.std;
        const shrink = stats.games / (stats.games + 20);
        perfOvr = anchor + clamp(z * 3.0 * shrink, -5, 7);
      }

      // Blend with existing OVR if returning player (nếu chưa có dữ liệu trận mới thì giữ nguyên OVR cũ)
      let over = oldRec
        ? stats && rawScore !== null
          ? Math.round(oldRec.over * blendOld + perfOvr * (1 - blendOld))
          : oldRec.over
        : Math.round(perfOvr);
      over = clamp(over, 68, 96);

      // Manual overrides
      const ov = config.overrides?.[pick.name] || config.overrides?.[pick.link];
      if (ov && typeof ov.over === "number") over = clamp(Math.round(ov.over), 50, 99);

      let pot = oldRec && oldRec.pot ? Math.max(over, oldRec.pot) : plBase(over, age);
      if (ov && typeof ov.pot === "number") pot = clamp(Math.round(ov.pot), over, 99);

      const splitsInRegion =
        oldRec && oldRec.region === reg ? oldRec.splitsInRegion || 0 : oldRec ? 0 : 0;

      const playerObj = {
        name: pick.name,
        lane,
        isStarter: true,
        over,
        age,
        nat,
        seasonK: 0,
        seasonD: 0,
        seasonA: 0,
        splitsInRegion,
        isImport,
        isListed: false,
      };
      newStarters.push(playerObj);

      // Update PLAYER_POT
      if (!newPlayerPot[teamId]) newPlayerPot[teamId] = {};
      newPlayerPot[teamId][pick.name] = pot;

      // Track transfers & OVR deltas
      if (!oldSet.has(normKey(pick.name))) {
        report.transfers.push({
          region: reg,
          team: teamId,
          lane,
          in: pick.name,
          from: oldRec ? oldRec.teamName : "Rookie/New",
          over,
          pot,
          games: stats?.games || 0,
        });
      } else if (oldRec && Math.abs(over - oldRec.over) >= 2) {
        report.ovrChanges.push({
          region: reg,
          team: teamId,
          name: pick.name,
          lane,
          oldOver: oldRec.over,
          newOver: over,
          delta: over - oldRec.over,
          games: stats?.games || 0,
          wr: stats ? Math.round((stats.wins / stats.games) * 100) : null,
        });
      }
    }

    // Update team in newTeamsByRegion
    const regList = newTeamsByRegion[plan.reg];
    const idx = regList.findIndex((t) => t.id === plan.team.id);
    if (idx >= 0 && newStarters.length === 5) {
      const avgOvr = newStarters.reduce((s, p) => s + p.over, 0) / 5;
      const newPower = clamp(Math.round(avgOvr + (plan.reg === "KR" || plan.reg === "CN" ? 5 : 4)), 60, 99);
      regList[idx] = {
        ...regList[idx],
        power: newPower,
        players: newStarters,
      };
    }

    // Detect displaced starters from this team
    const newSet = new Set(newStarters.map((p) => normKey(p.name)));
    for (const oldP of oldStarters) {
      const k = normKey(oldP.name);
      if (!newSet.has(k) && !placedNames.has(k)) {
        const rec = existingByName.get(k);
        report.displacedToFA.push({
          name: oldP.name,
          lane: oldP.lane,
          over: oldP.over,
          age: oldP.age,
          nat: oldP.nat,
          pot: rec?.pot || plBase(oldP.over, oldP.age),
          fromTeam: plan.team.id,
        });
      }
    }
  }

  // Merge displaced players into FREE_AGENTS & remove signed FAs
  const faMap = new Map();
  for (const fa of game.FREE_AGENTS) {
    if (!placedNames.has(normKey(fa.name))) {
      faMap.set(normKey(fa.name), fa);
    }
  }
  for (const d of report.displacedToFA) {
    const k = normKey(d.name);
    if (!faMap.has(k)) {
      faMap.set(k, {
        name: d.name,
        lane: d.lane,
        over: d.over,
        age: d.age,
        nat: d.nat,
        pot: d.pot,
      });
    }
  }
  const newFreeAgents = [...faMap.values()];

  // --- Print report ---
  console.log(`Đã khớp thành công: ${report.matchedCount}/${targetTeams.length} đội`);
  if (unmatchedTeams.length) {
    console.log(`\n[!] Đội chưa khớp tên trên Leaguepedia (${unmatchedTeams.length}):`);
    for (const u of unmatchedTeams) {
      console.log(`  - [${u.reg}] ${u.id} (${u.name}) — đã thử: ${u.tried.join(", ")}`);
    }
  }

  console.log(`\n[+] Chuyển nhượng / Tuyển thủ mới vào đội hình (${report.transfers.length}):`);
  for (const t of report.transfers.slice(0, 40)) {
    console.log(
      `  - [${t.region}] ${t.team.padEnd(5)} ${t.lane.padEnd(7)} IN: ${t.in.padEnd(14)} (từ ${t.from}) -> OVR ${t.over} / POT ${t.pot} (${t.games} trận)`
    );
  }
  if (report.transfers.length > 40) {
    console.log(`  ... và ${report.transfers.length - 40} thương vụ khác.`);
  }

  report.ovrChanges.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  console.log(`\n[~] Biến động OVR đáng chú ý (|Δ| >= 2, tổng ${report.ovrChanges.length}):`);
  for (const c of report.ovrChanges.slice(0, 20)) {
    const sign = c.delta > 0 ? "+" : "";
    console.log(
      `  - [${c.region}] ${c.team.padEnd(5)} ${c.name.padEnd(14)} (${c.lane.padEnd(7)}): ${c.oldOver} -> ${c.newOver} (${sign}${c.delta}) | ${c.games} trận${c.wr !== null ? `, WR ${c.wr}%` : ""}`
    );
  }

  console.log(`\n[-] Đẩy sang Free Agents (${report.displacedToFA.length}):`);
  console.log(
    "  " +
      report.displacedToFA
        .slice(0, 25)
        .map((d) => `${d.name}(${d.fromTeam})`)
        .join(", ") +
      (report.displacedToFA.length > 25 ? ` ... (+${report.displacedToFA.length - 25})` : "")
  );

  if (args.report) {
    fs.writeFileSync(path.resolve(ROOT, args.report), JSON.stringify(report, null, 2), "utf8");
    console.log(`\nĐã xuất báo cáo JSON tại: ${args.report}`);
  }

  if (!args.apply) {
    console.log(`\n(Chế độ DRY-RUN — chưa ghi thay đổi vào file game. Chạy lại với --apply để áp dụng.)`);
    return;
  }

  // --- Serialize & validate before writing ---
  const teamsJs =
    `const REGIONS=${JSON.stringify(game.REGIONS)},TEAMS_BY_REGION=${JSON.stringify(newTeamsByRegion)},ALL_TEAMS=Object.values(TEAMS_BY_REGION).flat();`;
  const faJs = `const FREE_AGENTS=${JSON.stringify(newFreeAgents)};`;
  const potJs = `const PLAYER_POT=Object.freeze(${JSON.stringify(newPlayerPot)});`;

  new vm.Script(teamsJs, { filename: "js/data/teams.js" });
  new vm.Script(faJs, { filename: "js/data/freeagents.js" });
  new vm.Script(potJs, { filename: "js/data/potencial.js" });

  fs.writeFileSync(path.join(ROOT, "js/data/teams.js"), teamsJs, "utf8");
  fs.writeFileSync(path.join(ROOT, "js/data/freeagents.js"), faJs, "utf8");
  fs.writeFileSync(path.join(ROOT, "js/data/potencial.js"), potJs, "utf8");
  writeStyles(styles);

  console.log(`\n[OK] Đã ghi cập nhật vào js/data/teams.js, js/data/freeagents.js và js/data/potencial.js!`);
}

main().catch((err) => {
  console.error("LỖI:", err.message);
  process.exit(1);
});

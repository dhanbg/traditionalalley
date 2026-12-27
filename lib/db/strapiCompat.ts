import crypto from "crypto";
import { eq, inArray, and, isNotNull, asc } from "drizzle-orm";
import { getDb, getPool } from "./index";
import { files, filesRelatedMph } from "./schema";
import { ENTITIES, resolveEntity, type EntityDef, type RelationDef } from "./registry";

// ---------------------------------------------------------------------------
// Query string parser (supports Strapi bracket syntax like filters[a][b][$eq]=x)
// ---------------------------------------------------------------------------
function setDeep(obj: any, keys: string[], value: any) {
  let curr = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    const nextK = keys[i + 1];
    const nextIsIdx = /^\d+$/.test(nextK);
    if (curr[k] === undefined || typeof curr[k] !== "object" || curr[k] === null) {
      curr[k] = nextIsIdx ? [] : {};
    }
    curr = curr[k];
  }
  const last = keys[keys.length - 1];
  if (curr[last] !== undefined && !Array.isArray(curr[last]) && typeof curr[last] !== "object") {
    curr[last] = [curr[last], value];
  } else if (Array.isArray(curr[last])) {
    curr[last].push(value);
  } else {
    curr[last] = value;
  }
}

export function parseStrapiQuery(search: string): Record<string, any> {
  const result: Record<string, any> = {};
  const qs = search.startsWith("?") ? search.slice(1) : search;
  if (!qs) return result;

  const params = new URLSearchParams(qs);
  for (const [rawKey, rawVal] of params.entries()) {
    if (rawKey === "_t") continue;
    const keys: string[] = [];
    const firstBracket = rawKey.indexOf("[");
    if (firstBracket === -1) {
      keys.push(rawKey);
    } else {
      keys.push(rawKey.slice(0, firstBracket));
      const rest = rawKey.slice(firstBracket);
      const regex = /\[([^\]]*)\]/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(rest)) !== null) {
        keys.push(match[1]);
      }
    }
    // Strip empty trailing array push key (e.g. filters[id][$in][])
    if (keys.length > 1 && keys[keys.length - 1] === "") {
      keys.pop();
      const parentKeys = keys.slice(0, -1);
      const lastKey = keys[keys.length - 1];
      let curr: any = result;
      for (const pk of parentKeys) {
        if (!curr[pk] || typeof curr[pk] !== "object") curr[pk] = {};
        curr = curr[pk];
      }
      if (!Array.isArray(curr[lastKey])) curr[lastKey] = [];
      curr[lastKey].push(rawVal);
    } else {
      setDeep(result, keys, rawVal);
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Row formatting & field helpers
// ---------------------------------------------------------------------------
function toIso(val: any): any {
  if (val instanceof Date) return val.toISOString();
  return val;
}

function rowToApi(entity: EntityDef, row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [attr, col] of Object.entries(entity.attrs)) {
    const prop = entity.colToProp[col];
    const val = row[prop];
    out[attr] = val !== undefined ? toIso(val) : null;
  }
  // Ensure id & documentId always present
  out.id = row.id;
  out.documentId = row.documentId ?? null;
  return out;
}

function fileRowToApi(row: typeof files.$inferSelect): Record<string, any> {
  return {
    id: row.id,
    documentId: row.documentId ?? null,
    name: row.name ?? null,
    alternativeText: row.alternativeText ?? null,
    caption: row.caption ?? null,
    width: row.width ?? null,
    height: row.height ?? null,
    formats: row.formats ?? null,
    hash: row.hash ?? null,
    ext: row.ext ?? null,
    mime: row.mime ?? null,
    size: row.size !== null && row.size !== undefined ? Number(row.size) : null,
    url: row.url ?? null,
    previewUrl: row.previewUrl ?? null,
    provider: row.provider ?? null,
    provider_metadata: row.providerMetadata ?? null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
    publishedAt: toIso(row.publishedAt),
  };
}

function dedupeByDocumentId(rows: Record<string, any>[], preferPublished = true): Record<string, any>[] {
  const map = new Map<string, Record<string, any>>();
  for (const row of rows) {
    const key = row.documentId ? `doc:${row.documentId}` : `id:${row.id}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, row);
      continue;
    }
    const existingPub = Boolean(existing.publishedAt);
    const curPub = Boolean(row.publishedAt);
    if (preferPublished) {
      if (!existingPub && curPub) map.set(key, row);
    } else {
      if (existingPub && !curPub) map.set(key, row);
    }
  }
  return Array.from(map.values());
}

function makeDocumentId(): string {
  const raw = crypto.randomBytes(18).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "");
  return raw.slice(0, 24).padEnd(24, "a");
}

// ---------------------------------------------------------------------------
// Batched link & media loaders
// ---------------------------------------------------------------------------
async function loadMediaMap(
  relatedType: string,
  ids: number[],
  allowedFields?: Set<string>
): Promise<Map<number, Record<string, any[]>>> {
  const out = new Map<number, Record<string, any[]>>();
  if (ids.length === 0) return out;
  const db = getDb();

  const links = await db
    .select()
    .from(filesRelatedMph)
    .where(
      and(
        eq(filesRelatedMph.relatedType, relatedType),
        inArray(filesRelatedMph.relatedId, ids)
      )
    )
    .orderBy(asc(filesRelatedMph.order), asc(filesRelatedMph.id));

  const filteredLinks = allowedFields
    ? links.filter((l) => l.field && allowedFields.has(l.field))
    : links;

  const fileIds = Array.from(new Set(filteredLinks.map((l) => l.fileId).filter((v): v is number => typeof v === "number")));
  if (fileIds.length === 0) return out;

  const fileRows = await db
    .select({
      id: files.id,
      documentId: files.documentId,
      name: files.name,
      alternativeText: files.alternativeText,
      caption: files.caption,
      width: files.width,
      height: files.height,
      formats: files.formats,
      hash: files.hash,
      ext: files.ext,
      mime: files.mime,
      size: files.size,
      url: files.url,
      previewUrl: files.previewUrl,
      provider: files.provider,
      createdAt: files.createdAt,
      updatedAt: files.updatedAt,
      publishedAt: files.publishedAt,
    })
    .from(files)
    .where(inArray(files.id, fileIds));
  const fileById = new Map<number, Record<string, any>>();
  for (const fr of fileRows) {
    fileById.set(fr.id, fileRowToApi(fr as typeof files.$inferSelect));
  }

  for (const link of filteredLinks) {
    if (!link.relatedId || !link.field || !link.fileId) continue;
    const fileApi = fileById.get(link.fileId);
    if (!fileApi) continue;
    let bucket = out.get(link.relatedId);
    if (!bucket) {
      bucket = {};
      out.set(link.relatedId, bucket);
    }
    if (!bucket[link.field]) bucket[link.field] = [];
    bucket[link.field].push(fileApi);
  }
  return out;
}

async function loadRelationRows(
  rel: RelationDef,
  srcIds: number[],
  includeDrafts: boolean
): Promise<Map<number, Record<string, any>[]>> {
  const out = new Map<number, Record<string, any>[]>();
  if (srcIds.length === 0) return out;
  const target = ENTITIES[rel.target];
  if (!target) return out;

  const pool = getPool();
  const tableMeta = (rel.linkTable as any)[Symbol.for("drizzle:Name")];
  const ordSql = rel.ordCol ? `, "${rel.ordCol}" AS ord` : ", id AS ord";
  const sql = `SELECT "${rel.srcCol}" AS src_id, "${rel.dstCol}" AS dst_id${ordSql} FROM "${tableMeta}" WHERE "${rel.srcCol}" = ANY($1::int[]) ORDER BY ord ASC NULLS LAST, id ASC`;
  const linkRes = await pool.query(sql, [srcIds]);

  const dstIds = Array.from(new Set(linkRes.rows.map((r: any) => Number(r.dst_id)).filter((n) => Number.isFinite(n))));
  if (dstIds.length === 0) return out;

  const db = getDb();
  const rawTargets = await db
    .select()
    .from(target.table)
    .where(inArray(target.table.id, dstIds));

  // If link points to a draft id while published view is requested, still resolve via document_id -> published row!
  const targetById = new Map<number, Record<string, any>>();
  const docIdsNeeded: string[] = [];
  for (const row of rawTargets as Record<string, any>[]) {
    if (includeDrafts || row.publishedAt) {
      targetById.set(row.id, row);
    } else if (row.documentId) {
      docIdsNeeded.push(row.documentId);
    }
  }

  if (docIdsNeeded.length > 0 && !includeDrafts) {
    const pubRows = await db
      .select()
      .from(target.table)
      .where(
        and(
          inArray(target.table.documentId, Array.from(new Set(docIdsNeeded))),
          isNotNull(target.table.publishedAt)
        )
      );
    const pubByDoc = new Map<string, Record<string, any>>();
    for (const pr of pubRows as Record<string, any>[]) {
      if (pr.documentId) pubByDoc.set(pr.documentId, pr);
    }
    for (const row of rawTargets as Record<string, any>[]) {
      if (!row.publishedAt && row.documentId && pubByDoc.has(row.documentId)) {
        targetById.set(row.id, pubByDoc.get(row.documentId)!);
      }
    }
  }

  const seenPerSrc = new Map<number, Set<string>>();
  for (const link of linkRes.rows) {
    const srcId = Number(link.src_id);
    const dstId = Number(link.dst_id);
    const row = targetById.get(dstId);
    if (!row) continue;
    const dedupeKey = row.documentId ? `d:${row.documentId}` : `i:${row.id}`;
    let seen = seenPerSrc.get(srcId);
    if (!seen) {
      seen = new Set();
      seenPerSrc.set(srcId, seen);
    }
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    let list = out.get(srcId);
    if (!list) {
      list = [];
      out.set(srcId, list);
    }
    list.push(row);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Populate parser & recursive hydrator
// ---------------------------------------------------------------------------
interface PopulatePlan {
  [key: string]: PopulatePlan | true;
}

function parsePopulate(raw: any): PopulatePlan | "*" | null {
  if (!raw) return null;
  if (raw === "*" || raw === "true" || raw === true) return "*";
  if (typeof raw === "string") {
    const plan: PopulatePlan = {};
    for (const part of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (part === "*") return "*";
      const segs = part.split(".");
      let curr: PopulatePlan = plan;
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (i === segs.length - 1) {
          if (!curr[seg]) curr[seg] = true;
        } else {
          if (!curr[seg] || curr[seg] === true) curr[seg] = {};
          curr = curr[seg] as PopulatePlan;
        }
      }
    }
    return Object.keys(plan).length > 0 ? plan : null;
  }
  if (Array.isArray(raw)) {
    const plan: PopulatePlan = {};
    for (const item of raw) {
      const sub = parsePopulate(item);
      if (sub === "*") return "*";
      if (sub) {
        for (const [k, v] of Object.entries(sub)) {
          plan[k] = v;
        }
      }
    }
    return Object.keys(plan).length > 0 ? plan : null;
  }
  if (typeof raw === "object") {
    const plan: PopulatePlan = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v === "*" || v === "true" || v === true) {
        plan[k] = true;
      } else if (v && typeof v === "object") {
        const inner = (v as any).populate;
        if (inner !== undefined) {
          const parsedInner = parsePopulate(inner);
          plan[k] = parsedInner === "*" ? ({ __star__: true } as any) : parsedInner || true;
        } else if (Object.keys(v).length > 0) {
          // Handle numeric array keys like populate[collection][populate][0]=category
          const parsedObj = parsePopulate(v);
          plan[k] = parsedObj === "*" ? ({ __star__: true } as any) : parsedObj || true;
        } else {
          plan[k] = true;
        }
      }
    }
    return Object.keys(plan).length > 0 ? plan : null;
  }
  return null;
}

function getAllPopulateKeys(entity: EntityDef): string[] {
  return [...Object.keys(entity.media), ...Object.keys(entity.relations)];
}

async function hydrateRows(
  entity: EntityDef,
  rows: Record<string, any>[],
  populateSpec: PopulatePlan | "*" | null,
  includeDrafts: boolean,
  depth = 0
): Promise<Record<string, any>[]> {
  if (rows.length === 0) return [];
  const apis = rows.map((r) => rowToApi(entity, r));
  if (!populateSpec || depth > 4) return apis;

  let plan: PopulatePlan;
  if (populateSpec === "*" || (populateSpec as any).__star__) {
    plan = {};
    for (const k of getAllPopulateKeys(entity)) plan[k] = true;
  } else {
    plan = populateSpec;
  }

  const ids = rows.map((r) => Number(r.id));
  const wantedMedia = new Set<string>();
  const wantedRels: [string, PopulatePlan | "*" | true][] = [];

  for (const [k, v] of Object.entries(plan)) {
    if (k === "__star__") continue;
    if (entity.media[k]) wantedMedia.add(k);
    else if (entity.relations[k]) wantedRels.push([k, v]);
  }

  if (wantedMedia.size > 0) {
    const mediaMap = await loadMediaMap(entity.relatedType, ids, wantedMedia);
    for (let i = 0; i < rows.length; i++) {
      const m = mediaMap.get(ids[i]);
      for (const field of wantedMedia) {
        const def = entity.media[field];
        const list = m?.[field] || [];
        apis[i][field] = def.multiple ? list : list[0] || null;
      }
    }
  }

  await Promise.all(
    wantedRels.map(async ([relName, subSpec]) => {
      const rel = entity.relations[relName];
      const target = ENTITIES[rel.target];
      if (!target) return;
      const relMap = await loadRelationRows(rel, ids, includeDrafts);
      // Gather all unique child rows to hydrate in one batch
      const allChildRows: Record<string, any>[] = [];
      const seenChild = new Set<number>();
      for (const list of relMap.values()) {
        for (const child of list) {
          if (!seenChild.has(child.id)) {
            seenChild.add(child.id);
            allChildRows.push(child);
          }
        }
      }

      let childPlan: PopulatePlan | "*" | null = null;
      if (subSpec && typeof subSpec === "object") {
        childPlan = (subSpec as any).__star__ ? "*" : (subSpec as PopulatePlan);
      } else if (subSpec === "*" || subSpec === true) {
        // One level deep: populate target's own media when "*" is used inside populate[rel][populate]=*
        childPlan = null;
        if (depth === 0 && populateSpec !== "*") {
          childPlan = {};
          for (const mk of Object.keys(target.media)) childPlan[mk] = true;
        }
      }

      const hydratedChildren = await hydrateRows(target, allChildRows, childPlan, includeDrafts, depth + 1);
      const childApiById = new Map<number, Record<string, any>>();
      for (let c = 0; c < allChildRows.length; c++) {
        childApiById.set(allChildRows[c].id, hydratedChildren[c]);
      }

      const isMany = rel.kind === "oneToMany" || rel.kind === "manyToMany";
      for (let i = 0; i < rows.length; i++) {
        const list = relMap.get(ids[i]) || [];
        const mapped = list.map((ch) => childApiById.get(ch.id)).filter(Boolean);
        apis[i][relName] = isMany ? mapped : mapped[0] || null;
      }
    })
  );

  return apis;
}

// ---------------------------------------------------------------------------
// Recursive Strapi filter evaluator (supports deep relations, $or, $and, ops)
// ---------------------------------------------------------------------------
function toComparable(v: any): any {
  if (v === null || v === undefined) return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    if (v === "true") return true;
    if (v === "false") return false;
    return v;
  }
  return v;
}

function evalScalarOp(fieldVal: any, op: string, target: any): boolean {
  switch (op) {
    case "$eq": {
      if (fieldVal === null || fieldVal === undefined) return target === "null" || target === null;
      if (typeof fieldVal === "boolean") return String(fieldVal) === String(target);
      if (typeof fieldVal === "number") return Number(fieldVal) === Number(target);
      return String(fieldVal) === String(target);
    }
    case "$eqi":
      if (fieldVal === null || fieldVal === undefined) return false;
      return String(fieldVal).toLowerCase() === String(target).toLowerCase();
    case "$ne":
      return !evalScalarOp(fieldVal, "$eq", target);
    case "$nei":
      return !evalScalarOp(fieldVal, "$eqi", target);
    case "$in": {
      const arr = Array.isArray(target) ? target : [target];
      return arr.some((item) => evalScalarOp(fieldVal, "$eq", item));
    }
    case "$notIn": {
      const arr = Array.isArray(target) ? target : [target];
      return !arr.some((item) => evalScalarOp(fieldVal, "$eq", item));
    }
    case "$contains":
      if (fieldVal === null || fieldVal === undefined) return false;
      return (typeof fieldVal === "string" ? fieldVal : JSON.stringify(fieldVal)).includes(String(target));
    case "$containsi":
      if (fieldVal === null || fieldVal === undefined) return false;
      return (typeof fieldVal === "string" ? fieldVal : JSON.stringify(fieldVal))
        .toLowerCase()
        .includes(String(target).toLowerCase());
    case "$notContains":
      return !evalScalarOp(fieldVal, "$contains", target);
    case "$notContainsi":
      return !evalScalarOp(fieldVal, "$containsi", target);
    case "$startsWith":
      return fieldVal != null && String(fieldVal).startsWith(String(target));
    case "$startsWithi":
      return fieldVal != null && String(fieldVal).toLowerCase().startsWith(String(target).toLowerCase());
    case "$endsWith":
      return fieldVal != null && String(fieldVal).endsWith(String(target));
    case "$endsWithi":
      return fieldVal != null && String(fieldVal).toLowerCase().endsWith(String(target).toLowerCase());
    case "$null": {
      const expectNull = target === true || target === "true";
      return expectNull ? fieldVal === null || fieldVal === undefined : fieldVal !== null && fieldVal !== undefined;
    }
    case "$notNull": {
      const expectNotNull = target === true || target === "true";
      return expectNotNull ? fieldVal !== null && fieldVal !== undefined : fieldVal === null || fieldVal === undefined;
    }
    case "$gt":
    case "$gte":
    case "$lt":
    case "$lte": {
      if (fieldVal === null || fieldVal === undefined) return false;
      const a = fieldVal instanceof Date ? fieldVal.getTime() : !isNaN(Number(fieldVal)) ? Number(fieldVal) : Date.parse(String(fieldVal));
      const b = target instanceof Date ? target.getTime() : !isNaN(Number(target)) ? Number(target) : Date.parse(String(target));
      if (Number.isNaN(a) || Number.isNaN(b)) {
        const sa = String(fieldVal);
        const sb = String(target);
        if (op === "$gt") return sa > sb;
        if (op === "$gte") return sa >= sb;
        if (op === "$lt") return sa < sb;
        return sa <= sb;
      }
      if (op === "$gt") return a > b;
      if (op === "$gte") return a >= b;
      if (op === "$lt") return a < b;
      return a <= b;
    }
    default:
      return evalScalarOp(fieldVal, "$eq", toComparable(target));
  }
}

function collectFilterRelations(entity: EntityDef, filters: any, out: Map<string, Set<string>>, prefix = "") {
  if (!filters || typeof filters !== "object") return;
  if (Array.isArray(filters)) {
    for (const item of filters) collectFilterRelations(entity, item, out, prefix);
    return;
  }
  for (const [k, v] of Object.entries(filters)) {
    if (k === "$or" || k === "$and" || k === "$not") {
      collectFilterRelations(entity, v, out, prefix);
      continue;
    }
    if (entity.relations[k] && v && typeof v === "object") {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (!out.has(prefix)) out.set(prefix, new Set());
      out.get(prefix)!.add(k);
      const target = ENTITIES[entity.relations[k].target];
      if (target) collectFilterRelations(target, v, out, fullKey);
    }
  }
}

type FilterContext = Map<string, Map<number, Record<string, any>[]>>;

async function preloadFilterContext(
  entity: EntityDef,
  rows: Record<string, any>[],
  filters: any,
  includeDrafts: boolean
): Promise<FilterContext> {
  const ctx: FilterContext = new Map();
  const needed = new Map<string, Set<string>>();
  collectFilterRelations(entity, filters, needed, "");
  if (needed.size === 0) return ctx;

  async function walk(curEntity: EntityDef, curRows: Record<string, any>[], prefix: string) {
    const relSet = needed.get(prefix);
    if (!relSet || curRows.length === 0) return;
    const ids = curRows.map((r) => Number(r.id));
    for (const relName of relSet) {
      const rel = curEntity.relations[relName];
      if (!rel) continue;
      const fullKey = prefix ? `${prefix}.${relName}` : relName;
      const relMap = await loadRelationRows(rel, ids, includeDrafts);
      ctx.set(fullKey, relMap);
      const nextEntity = ENTITIES[rel.target];
      if (nextEntity && needed.has(fullKey)) {
        const nextRows: Record<string, any>[] = [];
        const seen = new Set<number>();
        for (const list of relMap.values()) {
          for (const ch of list) {
            if (!seen.has(ch.id)) {
              seen.add(ch.id);
              nextRows.push(ch);
            }
          }
        }
        await walk(nextEntity, nextRows, fullKey);
      }
    }
  }

  await walk(entity, rows, "");
  return ctx;
}

function matchesFilter(
  entity: EntityDef,
  row: Record<string, any>,
  filters: any,
  ctx: FilterContext,
  prefix = ""
): boolean {
  if (!filters || typeof filters !== "object") return true;
  for (const [k, v] of Object.entries(filters)) {
    if (k === "$or") {
      const arr = Array.isArray(v) ? v : Object.values(v as any);
      if (!arr.some((sub) => matchesFilter(entity, row, sub, ctx, prefix))) return false;
      continue;
    }
    if (k === "$and") {
      const arr = Array.isArray(v) ? v : Object.values(v as any);
      if (!arr.every((sub) => matchesFilter(entity, row, sub, ctx, prefix))) return false;
      continue;
    }
    if (k === "$not") {
      if (matchesFilter(entity, row, v, ctx, prefix)) return false;
      continue;
    }

    if (entity.relations[k]) {
      const rel = entity.relations[k];
      const target = ENTITIES[rel.target];
      const fullKey = prefix ? `${prefix}.${k}` : k;
      const relatedRows = ctx.get(fullKey)?.get(Number(row.id)) || [];
      if (v && typeof v === "object" && ("$null" in v || "$notNull" in v)) {
        const isEmpty = relatedRows.length === 0;
        if ("$null" in v && (v as any).$null === "true" && !isEmpty) return false;
        if ("$null" in v && (v as any).$null === "false" && isEmpty) return false;
        if ("$notNull" in v && (v as any).$notNull === "true" && isEmpty) return false;
        if ("$notNull" in v && (v as any).$notNull === "false" && !isEmpty) return false;
        continue;
      }
      if (!target) continue;
      if (!relatedRows.some((r) => matchesFilter(target, r, v, ctx, fullKey))) return false;
      continue;
    }

    const col = entity.attrs[k];
    const prop = col ? entity.colToProp[col] : k;
    const fieldVal = row[prop];
    if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
      for (const [op, opVal] of Object.entries(v)) {
        if (!evalScalarOp(fieldVal, op, opVal)) return false;
      }
    } else {
      if (!evalScalarOp(fieldVal, "$eq", v)) return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Sorting & projection helpers
// ---------------------------------------------------------------------------
function parseSortSpecs(raw: any): { field: string; dir: "asc" | "desc" }[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : Object.values(raw);
  return items
    .flatMap((x) => (typeof x === "string" ? x.split(",") : []))
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [field, dir] = s.split(":");
      return { field: field.trim(), dir: (dir || "asc").toLowerCase() === "desc" ? "desc" : "asc" };
    });
}

function sortRows(entity: EntityDef, rows: Record<string, any>[], rawSort: any) {
  const specs = parseSortSpecs(rawSort);
  if (specs.length === 0) return rows;
  return [...rows].sort((a, b) => {
    for (const { field, dir } of specs) {
      const col = entity.attrs[field];
      const prop = col ? entity.colToProp[col] : field;
      const av = a[prop];
      const bv = b[prop];
      if (av === bv) continue;
      if (av === null || av === undefined) return dir === "asc" ? 1 : -1;
      if (bv === null || bv === undefined) return dir === "asc" ? -1 : 1;
      let cmp = 0;
      if (av instanceof Date && bv instanceof Date) cmp = av.getTime() - bv.getTime();
      else if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av).localeCompare(String(bv));
      if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
    }
    return 0;
  });
}

function projectFields(apiObj: Record<string, any>, rawFields: any): Record<string, any> {
  if (!rawFields) return apiObj;
  const list = (Array.isArray(rawFields) ? rawFields : typeof rawFields === "string" ? rawFields.split(",") : Object.values(rawFields))
    .map((f) => String(f).trim())
    .filter(Boolean);
  if (list.length === 0) return apiObj;
  const keep = new Set(["id", "documentId", ...list]);
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(apiObj)) {
    if (keep.has(k)) out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Write helpers (link sync + scalar coercion)
// ---------------------------------------------------------------------------
async function resolveTargetRowIds(target: EntityDef, ref: any): Promise<number[]> {
  if (ref === null || ref === undefined) return [];
  const rawList = Array.isArray(ref) ? ref : [ref];
  const ids: number[] = [];
  const numRefs: number[] = [];
  const docRefs: string[] = [];

  for (const item of rawList) {
    if (item === null || item === undefined) continue;
    if (typeof item === "number") numRefs.push(item);
    else if (typeof item === "string") {
      if (/^\d+$/.test(item)) numRefs.push(Number(item));
      else docRefs.push(item);
    } else if (typeof item === "object") {
      if (item.documentId) docRefs.push(String(item.documentId));
      else if (item.id !== undefined) {
        if (/^\d+$/.test(String(item.id))) numRefs.push(Number(item.id));
        else docRefs.push(String(item.id));
      }
    }
  }

  const db = getDb();
  if (numRefs.length > 0) {
    const found = await db
      .select({ id: target.table.id })
      .from(target.table)
      .where(inArray(target.table.id, numRefs));
    ids.push(...found.map((f: any) => Number(f.id)));
  }
  if (docRefs.length > 0) {
    const found = await db
      .select({ id: target.table.id, documentId: target.table.documentId, publishedAt: target.table.publishedAt })
      .from(target.table)
      .where(inArray(target.table.documentId, docRefs));
    const grouped = new Map<string, any>();
    for (const row of found as any[]) {
      const existing = grouped.get(row.documentId);
      if (
        !existing ||
        (!existing.publishedAt && row.publishedAt) ||
        (Boolean(existing.publishedAt) === Boolean(row.publishedAt) && Number(row.id) > Number(existing.id))
      ) {
        grouped.set(row.documentId, row);
      }
    }
    ids.push(...Array.from(grouped.values()).map((r) => Number(r.id)));
  }
  return Array.from(new Set(ids));
}

async function syncRelationLinks(rel: RelationDef, srcRowIds: number[], rawValue: any) {
  const target = ENTITIES[rel.target];
  if (!target || srcRowIds.length === 0) return;
  const pool = getPool();
  const tableMeta = (rel.linkTable as any)[Symbol.for("drizzle:Name")];

  const isObjOp =
    rawValue &&
    typeof rawValue === "object" &&
    !Array.isArray(rawValue) &&
    ("connect" in rawValue || "disconnect" in rawValue || "set" in rawValue);

  if (isObjOp) {
    if ("set" in rawValue) {
      const targetIds = await resolveTargetRowIds(target, rawValue.set);
      await pool.query(`DELETE FROM "${tableMeta}" WHERE "${rel.srcCol}" = ANY($1::int[])`, [srcRowIds]);
      for (const sid of srcRowIds) {
        let ord = 1;
        for (const tid of targetIds) {
          if (rel.ordCol) {
            await pool.query(
              `INSERT INTO "${tableMeta}" ("${rel.srcCol}", "${rel.dstCol}", "${rel.ordCol}") VALUES ($1, $2, $3)`,
              [sid, tid, ord++]
            );
          } else {
            await pool.query(
              `INSERT INTO "${tableMeta}" ("${rel.srcCol}", "${rel.dstCol}") VALUES ($1, $2)`,
              [sid, tid]
            );
          }
        }
      }
    }
    if ("disconnect" in rawValue) {
      const discIds = await resolveTargetRowIds(target, rawValue.disconnect);
      if (discIds.length > 0) {
        await pool.query(
          `DELETE FROM "${tableMeta}" WHERE "${rel.srcCol}" = ANY($1::int[]) AND "${rel.dstCol}" = ANY($2::int[])`,
          [srcRowIds, discIds]
        );
      }
    }
    if ("connect" in rawValue) {
      const connIds = await resolveTargetRowIds(target, rawValue.connect);
      for (const sid of srcRowIds) {
        for (const tid of connIds) {
          const exists = await pool.query(
            `SELECT 1 FROM "${tableMeta}" WHERE "${rel.srcCol}" = $1 AND "${rel.dstCol}" = $2 LIMIT 1`,
            [sid, tid]
          );
          if (exists.rowCount === 0) {
            if (rel.ordCol) {
              const parentCol = rel.kind === "manyToOne" ? rel.dstCol : rel.srcCol;
              const parentVal = rel.kind === "manyToOne" ? tid : sid;
              const maxRes = await pool.query(
                `SELECT COALESCE(MAX("${rel.ordCol}"), 0)::int + 1 AS next_ord FROM "${tableMeta}" WHERE "${parentCol}" = $1`,
                [parentVal]
              );
              const nextOrd = Number(maxRes.rows[0]?.next_ord || 1);
              await pool.query(
                `INSERT INTO "${tableMeta}" ("${rel.srcCol}", "${rel.dstCol}", "${rel.ordCol}") VALUES ($1, $2, $3)`,
                [sid, tid, nextOrd]
              );
            } else {
              await pool.query(
                `INSERT INTO "${tableMeta}" ("${rel.srcCol}", "${rel.dstCol}") VALUES ($1, $2)`,
                [sid, tid]
              );
            }
          }
        }
      }
    }
    return;
  }

  // Direct replace (scalar ID, documentId, array, or null)
  const prevOrdByPair = new Map<string, number>();
  if (rel.ordCol && rel.kind === "manyToOne") {
    const prevRes = await pool.query(
      `SELECT "${rel.srcCol}" AS sid, "${rel.dstCol}" AS tid, "${rel.ordCol}" AS ord FROM "${tableMeta}" WHERE "${rel.srcCol}" = ANY($1::int[])`,
      [srcRowIds]
    );
    for (const row of prevRes.rows) {
      if (row.ord !== null && row.ord !== undefined) {
        prevOrdByPair.set(`${row.sid}:${row.tid}`, Number(row.ord));
      }
    }
  }
  await pool.query(`DELETE FROM "${tableMeta}" WHERE "${rel.srcCol}" = ANY($1::int[])`, [srcRowIds]);
  if (rawValue === null || rawValue === undefined || rawValue === "") return;
  const targetIds = await resolveTargetRowIds(target, rawValue);
  for (const sid of srcRowIds) {
    let ord = 1;
    for (const tid of targetIds) {
      if (rel.ordCol) {
        let linkOrd: number;
        if (rel.kind === "manyToOne") {
          const prevOrd = prevOrdByPair.get(`${sid}:${tid}`);
          if (prevOrd !== undefined) {
            linkOrd = prevOrd;
          } else {
            const maxRes = await pool.query(
              `SELECT COALESCE(MAX("${rel.ordCol}"), 0)::int + 1 AS next_ord FROM "${tableMeta}" WHERE "${rel.dstCol}" = $1`,
              [tid]
            );
            linkOrd = Number(maxRes.rows[0]?.next_ord || 1);
          }
        } else {
          linkOrd = ord++;
        }
        await pool.query(
          `INSERT INTO "${tableMeta}" ("${rel.srcCol}", "${rel.dstCol}", "${rel.ordCol}") VALUES ($1, $2, $3)`,
          [sid, tid, linkOrd]
        );
      } else {
        await pool.query(
          `INSERT INTO "${tableMeta}" ("${rel.srcCol}", "${rel.dstCol}") VALUES ($1, $2)`,
          [sid, tid]
        );
      }
    }
  }
}

async function syncMediaLinks(entity: EntityDef, srcRowIds: number[], field: string, rawValue: any) {
  if (srcRowIds.length === 0) return;
  const pool = getPool();
  await pool.query(
    `DELETE FROM files_related_mph WHERE related_type = $1 AND field = $2 AND related_id = ANY($3::int[])`,
    [entity.relatedType, field, srcRowIds]
  );
  if (rawValue === null || rawValue === undefined) return;
  const arr = Array.isArray(rawValue) ? rawValue : [rawValue];
  const fileIds = arr
    .map((v) => (typeof v === "object" && v !== null ? Number(v.id) : Number(v)))
    .filter((n) => Number.isFinite(n) && n > 0);
  for (const sid of srcRowIds) {
    let ord = 1;
    for (const fid of fileIds) {
      await pool.query(
        `INSERT INTO files_related_mph (file_id, related_id, related_type, field, "order") VALUES ($1, $2, $3, $4, $5)`,
        [fid, sid, entity.relatedType, field, ord++]
      );
    }
  }
}

function coerceWriteValue(colName: string, prop: string, val: any): any {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (/_at$|_expiry$|^valid_from$|^valid_until$/.test(colName)) {
    if (val instanceof Date) return val;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return val;
}

function splitPayload(entity: EntityDef, rawBody: any) {
  const input = rawBody && typeof rawBody === "object" && "data" in rawBody && rawBody.data && typeof rawBody.data === "object"
    ? rawBody.data
    : rawBody || {};
  const scalars: Record<string, any> = {};
  const relations: Record<string, any> = {};
  const media: Record<string, any> = {};

  for (const [k, v] of Object.entries(input)) {
    if (k === "id" || k === "documentId" || k === "createdAt" || k === "updatedAt") continue;
    if (entity.relations[k]) {
      relations[k] = v;
    } else if (entity.media[k]) {
      media[k] = v;
    } else if (entity.attrs[k]) {
      const col = entity.attrs[k];
      const prop = entity.colToProp[col];
      scalars[prop] = coerceWriteValue(col, prop, v);
    }
  }
  return { scalars, relations, media };
}

// ---------------------------------------------------------------------------
// SQL WHERE / SELECT / ORDER BY compiler (avoids full-table scans & egress)
// ---------------------------------------------------------------------------
const SAFE_IDENT = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function quoteIdent(name: string): string {
  if (!SAFE_IDENT.test(name)) {
    throw new Error(`Unsafe SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

function escapeLike(val: unknown): string {
  return String(val).replace(/[\\%_]/g, "\\$&");
}

function sqlRowToEntityRow(entity: EntityDef, pgRow: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [col, prop] of Object.entries(entity.colToProp)) {
    if (col in pgRow) {
      out[prop] = pgRow[col];
    }
  }
  return out;
}

function normalizeRequestedFields(rawFields: any): string[] {
  if (!rawFields) return [];
  const list = Array.isArray(rawFields)
    ? rawFields
    : typeof rawFields === "string"
      ? rawFields.split(",")
      : Object.values(rawFields);
  return list.map((f) => String(f).trim()).filter(Boolean);
}

function buildSelectColumns(entity: EntityDef, alias: string, rawFields: any, rawSort: any): string {
  const requested = normalizeRequestedFields(rawFields);
  if (requested.length === 0) return `${alias}.*`;

  const cols = new Set<string>(["id", "document_id", "published_at"]);
  for (const f of requested) {
    const col = entity.attrs[f];
    if (!col) return `${alias}.*`;
    cols.add(col);
  }
  for (const s of parseSortSpecs(rawSort)) {
    const col = entity.attrs[s.field];
    if (col) cols.add(col);
  }
  return Array.from(cols)
    .map((c) => `${alias}.${quoteIdent(c)}`)
    .join(", ");
}

function pushParam(params: any[], value: any): string {
  params.push(value);
  return `$${params.length}`;
}

function isStrictInt(val: any): boolean {
  if (typeof val === "number") return Number.isInteger(val);
  return typeof val === "string" && /^-?\d+$/.test(val.trim());
}

function coerceSqlScalar(col: string, val: any): { ok: boolean; value: any } {
  if (val === null || val === undefined) return { ok: true, value: null };
  if (col === "id") {
    if (!isStrictInt(val)) return { ok: false, value: null };
    return { ok: true, value: Number(val) };
  }
  if (val instanceof Date) return { ok: true, value: val };
  if (typeof val === "boolean" || typeof val === "number" || typeof val === "string") {
    return { ok: true, value: val };
  }
  return { ok: true, value: String(val) };
}

function compileScalarOpSql(ref: string, col: string, op: string, target: any, params: any[]): string | null {
  switch (op) {
    case "$eq": {
      if (target === "null" || target === null) return `${ref} IS NULL`;
      const c = coerceSqlScalar(col, target);
      if (!c.ok) return "FALSE";
      return `${ref} = ${pushParam(params, c.value)}`;
    }
    case "$eqi": {
      if (target === null || target === undefined) return "FALSE";
      return `LOWER(${ref}::text) = LOWER(${pushParam(params, String(target))})`;
    }
    case "$ne": {
      if (target === "null" || target === null) return `${ref} IS NOT NULL`;
      const c = coerceSqlScalar(col, target);
      if (!c.ok) return "TRUE";
      return `(${ref} IS NULL OR ${ref} <> ${pushParam(params, c.value)})`;
    }
    case "$nei": {
      if (target === null || target === undefined) return "TRUE";
      return `(${ref} IS NULL OR LOWER(${ref}::text) <> LOWER(${pushParam(params, String(target))}))`;
    }
    case "$in":
    case "$notIn": {
      const arr = Array.isArray(target) ? target : [target];
      const hasNull = arr.some((item) => item === "null" || item === null);
      const nonNullPlaceholders: string[] = [];
      for (const item of arr) {
        if (item === "null" || item === null) continue;
        const c = coerceSqlScalar(col, item);
        if (!c.ok) continue;
        nonNullPlaceholders.push(pushParam(params, c.value));
      }
      const parts: string[] = [];
      if (hasNull) parts.push(`${ref} IS NULL`);
      if (nonNullPlaceholders.length > 0) parts.push(`${ref} IN (${nonNullPlaceholders.join(", ")})`);
      const matchExpr = parts.length > 0 ? `(${parts.join(" OR ")})` : "FALSE";
      if (op === "$in") return matchExpr;
      if (hasNull) return `(${ref} IS NOT NULL AND NOT ${matchExpr})`;
      return nonNullPlaceholders.length > 0 ? `(${ref} IS NULL OR NOT (${ref} IN (${nonNullPlaceholders.join(", ")})))` : "TRUE";
    }
    case "$contains":
      return `${ref}::text LIKE ${pushParam(params, `%${escapeLike(target)}%`)} ESCAPE '\\'`;
    case "$containsi":
      return `${ref}::text ILIKE ${pushParam(params, `%${escapeLike(target)}%`)} ESCAPE '\\'`;
    case "$notContains":
      return `(${ref} IS NULL OR ${ref}::text NOT LIKE ${pushParam(params, `%${escapeLike(target)}%`)} ESCAPE '\\')`;
    case "$notContainsi":
      return `(${ref} IS NULL OR ${ref}::text NOT ILIKE ${pushParam(params, `%${escapeLike(target)}%`)} ESCAPE '\\')`;
    case "$startsWith":
      return `${ref}::text LIKE ${pushParam(params, `${escapeLike(target)}%`)} ESCAPE '\\'`;
    case "$startsWithi":
      return `${ref}::text ILIKE ${pushParam(params, `${escapeLike(target)}%`)} ESCAPE '\\'`;
    case "$endsWith":
      return `${ref}::text LIKE ${pushParam(params, `%${escapeLike(target)}`)} ESCAPE '\\'`;
    case "$endsWithi":
      return `${ref}::text ILIKE ${pushParam(params, `%${escapeLike(target)}`)} ESCAPE '\\'`;
    case "$null": {
      const expectNull = target === true || target === "true";
      return expectNull ? `${ref} IS NULL` : `${ref} IS NOT NULL`;
    }
    case "$notNull": {
      const expectNotNull = target === true || target === "true";
      return expectNotNull ? `${ref} IS NOT NULL` : `${ref} IS NULL`;
    }
    case "$gt":
    case "$gte":
    case "$lt":
    case "$lte": {
      if (target === null || target === undefined) return "FALSE";
      const c = coerceSqlScalar(col, target);
      if (!c.ok) return "FALSE";
      const sqlOp = op === "$gt" ? ">" : op === "$gte" ? ">=" : op === "$lt" ? "<" : "<=";
      return `${ref} ${sqlOp} ${pushParam(params, c.value)}`;
    }
    default: {
      const c = coerceSqlScalar(col, toComparable(target));
      if (!c.ok) return "FALSE";
      return `${ref} = ${pushParam(params, c.value)}`;
    }
  }
}

function compileWhereSql(
  entity: EntityDef,
  alias: string,
  filters: any,
  params: any[],
  includeDrafts: boolean,
  ctx: { seq: number }
): string | null {
  if (!filters || typeof filters !== "object") return "TRUE";
  const clauses: string[] = [];

  for (const [k, v] of Object.entries(filters)) {
    if (k === "$or") {
      const arr = Array.isArray(v) ? v : Object.values(v as any);
      if (arr.length === 0) continue;
      const parts: string[] = [];
      for (const sub of arr) {
        const compiled = compileWhereSql(entity, alias, sub, params, includeDrafts, ctx);
        if (compiled === null) return null;
        parts.push(`(${compiled})`);
      }
      clauses.push(`(${parts.join(" OR ")})`);
      continue;
    }
    if (k === "$and") {
      const arr = Array.isArray(v) ? v : Object.values(v as any);
      for (const sub of arr) {
        const compiled = compileWhereSql(entity, alias, sub, params, includeDrafts, ctx);
        if (compiled === null) return null;
        clauses.push(`(${compiled})`);
      }
      continue;
    }
    if (k === "$not") {
      const compiled = compileWhereSql(entity, alias, v, params, includeDrafts, ctx);
      if (compiled === null) return null;
      clauses.push(`NOT (${compiled})`);
      continue;
    }

    if (entity.relations[k]) {
      const rel = entity.relations[k];
      const target = ENTITIES[rel.target];
      if (!target) return null;
      const linkTable = (rel.linkTable as any)?.[Symbol.for("drizzle:Name")];
      if (!linkTable || !SAFE_IDENT.test(linkTable)) return null;

      const idx = ++ctx.seq;
      const lAlias = `l${idx}`;
      const tAlias = `t${idx}`;

      if (v && typeof v === "object" && ("$null" in v || "$notNull" in v)) {
        const pubCheck = includeDrafts
          ? "TRUE"
          : `(${tAlias}."published_at" IS NOT NULL OR (${tAlias}."document_id" IS NOT NULL AND EXISTS (SELECT 1 FROM ${quoteIdent(target.tableName)} p${idx} WHERE p${idx}."document_id" = ${tAlias}."document_id" AND p${idx}."published_at" IS NOT NULL)))`;
        const existsExpr = `EXISTS (SELECT 1 FROM ${quoteIdent(linkTable)} ${lAlias} JOIN ${quoteIdent(target.tableName)} ${tAlias} ON ${tAlias}."id" = ${lAlias}.${quoteIdent(rel.dstCol)} WHERE ${lAlias}.${quoteIdent(rel.srcCol)} = ${alias}."id" AND ${pubCheck})`;
        if ("$null" in v) {
          const wantNull = (v as any).$null === "true" || (v as any).$null === true;
          clauses.push(wantNull ? `NOT ${existsExpr}` : existsExpr);
        }
        if ("$notNull" in v) {
          const wantNotNull = (v as any).$notNull === "true" || (v as any).$notNull === true;
          clauses.push(wantNotNull ? existsExpr : `NOT ${existsExpr}`);
        }
        continue;
      }

      const subDirect = compileWhereSql(target, tAlias, v, params, includeDrafts, ctx);
      if (subDirect === null) return null;

      if (includeDrafts) {
        clauses.push(
          `EXISTS (SELECT 1 FROM ${quoteIdent(linkTable)} ${lAlias} JOIN ${quoteIdent(target.tableName)} ${tAlias} ON ${tAlias}."id" = ${lAlias}.${quoteIdent(rel.dstCol)} WHERE ${lAlias}.${quoteIdent(rel.srcCol)} = ${alias}."id" AND (${subDirect}))`
        );
      } else {
        const pIdx = ++ctx.seq;
        const pAlias = `p${pIdx}`;
        const subPub = compileWhereSql(target, pAlias, v, params, includeDrafts, ctx);
        if (subPub === null) return null;
        clauses.push(
          `EXISTS (SELECT 1 FROM ${quoteIdent(linkTable)} ${lAlias} JOIN ${quoteIdent(target.tableName)} ${tAlias} ON ${tAlias}."id" = ${lAlias}.${quoteIdent(rel.dstCol)} WHERE ${lAlias}.${quoteIdent(rel.srcCol)} = ${alias}."id" AND ((${tAlias}."published_at" IS NOT NULL AND (${subDirect})) OR (${tAlias}."published_at" IS NULL AND ${tAlias}."document_id" IS NOT NULL AND EXISTS (SELECT 1 FROM ${quoteIdent(target.tableName)} ${pAlias} WHERE ${pAlias}."document_id" = ${tAlias}."document_id" AND ${pAlias}."published_at" IS NOT NULL AND (${subPub})))))`
        );
      }
      continue;
    }

    const col = entity.attrs[k];
    if (!col) return null;
    const ref = `${alias}.${quoteIdent(col)}`;
    if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
      for (const [op, opVal] of Object.entries(v)) {
        const opSql = compileScalarOpSql(ref, col, op, opVal, params);
        if (opSql === null) return null;
        clauses.push(opSql);
      }
    } else {
      const eqSql = compileScalarOpSql(ref, col, "$eq", v, params);
      if (eqSql === null) return null;
      clauses.push(eqSql);
    }
  }

  return clauses.length > 0 ? clauses.join(" AND ") : "TRUE";
}

function buildOrderBySql(entity: EntityDef, alias: string, rawSort: any): string | null {
  const specs = parseSortSpecs(rawSort);
  if (specs.length === 0) return `${alias}."id" ASC`;
  const parts: string[] = [];
  for (const { field, dir } of specs) {
    const col = entity.attrs[field];
    if (!col) return null;
    parts.push(`${alias}.${quoteIdent(col)} ${dir === "desc" ? "DESC NULLS LAST" : "ASC NULLS LAST"}`);
  }
  parts.push(`${alias}."id" ASC`);
  return parts.join(", ");
}

// ---------------------------------------------------------------------------
// Main Strapi v5 Compatibility Entrypoint
// ---------------------------------------------------------------------------
export async function handleStrapiRequest(
  method: string,
  endpointAndQuery: string,
  rawBody?: any
): Promise<{ status: number; body: any }> {
  const upperMethod = method.toUpperCase();
  const qIdx = endpointAndQuery.indexOf("?");
  const rawPath = qIdx === -1 ? endpointAndQuery : endpointAndQuery.slice(0, qIdx);
  const search = qIdx === -1 ? "" : endpointAndQuery.slice(qIdx);

  const normalized = rawPath.replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "");
  const withoutApi = normalized.startsWith("api/") ? normalized.slice(4) : normalized;
  const segments = withoutApi.split("/").filter(Boolean);
  const resource = segments[0];
  const idOrDocId = segments[1] ? decodeURIComponent(segments[1]) : null;

  const entity = resolveEntity(resource);
  if (!entity) {
    return { status: 404, body: { data: null, error: { status: 404, message: `Unknown resource: ${resource}` } } };
  }

  const query = parseStrapiQuery(search);
  const db = getDb();
  const pool = getPool();

  // ---- GET ----
  if (upperMethod === "GET") {
    const includeDrafts = query.status === "draft" || query.publicationState === "preview";
    const populateSpec = parsePopulate(query.populate);
    const selectCols = buildSelectColumns(entity, "t0", query.fields, query.sort);
    const tableIdent = quoteIdent(entity.tableName);

    // Single record GET /api/:resource/:idOrDocId (at most 1 row fetched from Postgres)
    if (idOrDocId) {
      let match: Record<string, any> | undefined;
      const docRes = await pool.query(
        `SELECT ${selectCols} FROM ${tableIdent} t0 WHERE t0."document_id" = $1 ORDER BY (t0."published_at" IS NOT NULL) DESC, t0."id" ASC LIMIT 1`,
        [idOrDocId]
      );
      if (docRes.rows.length > 0) {
        match = sqlRowToEntityRow(entity, docRes.rows[0]);
      } else if (/^\d+$/.test(idOrDocId)) {
        const pubClause = includeDrafts ? "" : ` AND t0."published_at" IS NOT NULL`;
        const idRes = await pool.query(
          `SELECT ${selectCols} FROM ${tableIdent} t0 WHERE t0."id" = $1${pubClause} LIMIT 1`,
          [Number(idOrDocId)]
        );
        if (idRes.rows.length > 0) {
          match = sqlRowToEntityRow(entity, idRes.rows[0]);
        }
      }
      if (!match) {
        return { status: 404, body: { data: null, error: { status: 404, message: "Not found" } } };
      }
      const [hydrated] = await hydrateRows(entity, [match], populateSpec, includeDrafts);
      return { status: 200, body: { data: projectFields(hydrated, query.fields), meta: {} } };
    }

    // Collection GET: push WHERE, ORDER BY, COUNT(*), LIMIT/OFFSET into PostgreSQL
    const pag = query.pagination || {};
    let page = Number(pag.page || 1);
    let pageSize = Number(pag.pageSize || pag.limit || 25);
    if (!Number.isFinite(page) || page < 1) page = 1;
    if (!Number.isFinite(pageSize) || pageSize < 1) pageSize = 25;
    const offset = pag.start !== undefined ? Math.max(0, Number(pag.start) || 0) : (page - 1) * pageSize;
    const limit = pag.start !== undefined ? Math.max(1, Number(pag.limit || 25) || 25) : pageSize;

    const params: any[] = [];
    const whereSql =
      query.filters && typeof query.filters === "object"
        ? compileWhereSql(entity, "t0", query.filters, params, includeDrafts, { seq: 0 })
        : "TRUE";

    if (whereSql !== null) {
      const fullWhere = includeDrafts ? whereSql : `t0."published_at" IS NOT NULL AND (${whereSql})`;
      const orderBySql = buildOrderBySql(entity, "t0", query.sort);

      if (!includeDrafts && orderBySql !== null) {
        const countParams = [...params];
        const dataParams = [...params, limit, offset];
        const [countRes, dataRes] = await Promise.all([
          pool.query(`SELECT COUNT(*)::int AS total FROM ${tableIdent} t0 WHERE ${fullWhere}`, countParams),
          pool.query(
            `SELECT ${selectCols} FROM ${tableIdent} t0 WHERE ${fullWhere} ORDER BY ${orderBySql} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            dataParams
          ),
        ]);
        const total = Number(countRes.rows[0]?.total || 0);
        const sliced = dataRes.rows.map((r) => sqlRowToEntityRow(entity, r));
        const hydrated = await hydrateRows(entity, sliced, populateSpec, includeDrafts);
        const projected = hydrated.map((h) => projectFields(h, query.fields));
        return {
          status: 200,
          body: {
            data: entity.singular ? projected[0] || null : projected,
            meta: {
              pagination: {
                page,
                pageSize,
                pageCount: Math.max(1, Math.ceil(total / pageSize)),
                total,
              },
            },
          },
        };
      }

      // Draft view (or non-SQL sort): still filter in SQL before deduping/sorting/paginating
      const filteredRes = await pool.query(
        `SELECT ${selectCols} FROM ${tableIdent} t0 WHERE ${fullWhere}`,
        params
      );
      let rows = filteredRes.rows.map((r) => sqlRowToEntityRow(entity, r));
      if (includeDrafts) {
        rows = dedupeByDocumentId(rows, true);
      }
      rows = sortRows(entity, rows, query.sort);
      const total = rows.length;
      const sliced = rows.slice(offset, offset + limit);
      const hydrated = await hydrateRows(entity, sliced, populateSpec, includeDrafts);
      const projected = hydrated.map((h) => projectFields(h, query.fields));
      return {
        status: 200,
        body: {
          data: entity.singular ? projected[0] || null : projected,
          meta: {
            pagination: {
              page,
              pageSize,
              pageCount: Math.max(1, Math.ceil(total / pageSize)),
              total,
            },
          },
        },
      };
    }

    // Fallback for any unrecognized filter shape
    const rawRows = (await db.select().from(entity.table)) as Record<string, any>[];
    let rows = includeDrafts
      ? dedupeByDocumentId(rawRows, true)
      : rawRows.filter((r) => Boolean(r.publishedAt));

    if (query.filters && typeof query.filters === "object") {
      const ctx = await preloadFilterContext(entity, rows, query.filters, includeDrafts);
      rows = rows.filter((r) => matchesFilter(entity, r, query.filters, ctx));
    }

    rows = sortRows(entity, rows, query.sort);
    const total = rows.length;
    const sliced = rows.slice(offset, offset + limit);
    const hydrated = await hydrateRows(entity, sliced, populateSpec, includeDrafts);
    const projected = hydrated.map((h) => projectFields(h, query.fields));

    return {
      status: 200,
      body: {
        data: entity.singular ? projected[0] || null : projected,
        meta: {
          pagination: {
            page,
            pageSize,
            pageCount: Math.max(1, Math.ceil(total / pageSize)),
            total,
          },
        },
      },
    };
  }

  // ---- POST ----
  if (upperMethod === "POST") {
    const { scalars, relations, media } = splitPayload(entity, rawBody);
    const now = new Date();
    const docId = makeDocumentId();

    const insertValues: Record<string, any> = {
      ...scalars,
      documentId: docId,
      createdAt: now,
      updatedAt: now,
      publishedAt: rawBody?.data?.publishedAt === null ? null : now,
    };

    const [created] = (await db.insert(entity.table).values(insertValues).returning()) as Record<string, any>[];
    for (const [relName, relVal] of Object.entries(relations)) {
      await syncRelationLinks(entity.relations[relName], [created.id], relVal);
    }
    for (const [mediaField, mediaVal] of Object.entries(media)) {
      await syncMediaLinks(entity, [created.id], mediaField, mediaVal);
    }
    const populateSpec = parsePopulate(query.populate) || "*";
    const [hydrated] = await hydrateRows(entity, [created], populateSpec, true);
    return { status: 200, body: { data: hydrated, meta: {} } };
  }

  // ---- PUT / PATCH ----
  if (upperMethod === "PUT" || upperMethod === "PATCH") {
    if (!idOrDocId) {
      return { status: 400, body: { data: null, error: { status: 400, message: "Missing record id" } } };
    }
    let targets: Record<string, any>[] = (await db
      .select()
      .from(entity.table)
      .where(eq(entity.table.documentId, idOrDocId))) as Record<string, any>[];

    if (targets.length === 0 && /^\d+$/.test(idOrDocId)) {
      const byId = (await db
        .select()
        .from(entity.table)
        .where(eq(entity.table.id, Number(idOrDocId)))) as Record<string, any>[];
      if (byId.length > 0 && byId[0].documentId) {
        targets = (await db
          .select()
          .from(entity.table)
          .where(eq(entity.table.documentId, byId[0].documentId))) as Record<string, any>[];
      } else {
        targets = byId;
      }
    }

    if (targets.length === 0) {
      return { status: 404, body: { data: null, error: { status: 404, message: "Not found" } } };
    }

    const targetIds = targets.map((t) => Number(t.id));
    const { scalars, relations, media } = splitPayload(entity, rawBody);
    const hasPublishedAt = Object.prototype.hasOwnProperty.call(scalars, "publishedAt");
    const requestedPubAt = scalars.publishedAt;
    const updateValues: Record<string, any> = {
      ...scalars,
      updatedAt: new Date(),
    };

    // Preserve Strapi draft/published row separation: never stamp published_at onto draft rows
    // when a document already has a separate published row (or multiple rows).
    let updatedRows: Record<string, any>[] = [];
    if (hasPublishedAt && requestedPubAt !== null && targets.length > 1) {
      const existingPubRows = targets.filter((t) => Boolean(t.publishedAt));
      const { publishedAt: _omitPub, ...scalarsWithoutPub } = updateValues;
      if (existingPubRows.length > 0) {
        const draftIds = targets.filter((t) => !t.publishedAt).map((t) => Number(t.id));
        const pubIds = existingPubRows.map((t) => Number(t.id));
        if (draftIds.length > 0) {
          const dr = (await db
            .update(entity.table)
            .set(scalarsWithoutPub)
            .where(inArray(entity.table.id, draftIds))
            .returning()) as Record<string, any>[];
          updatedRows.push(...dr);
        }
        const pr = (await db
          .update(entity.table)
          .set(updateValues)
          .where(inArray(entity.table.id, pubIds))
          .returning()) as Record<string, any>[];
        updatedRows.push(...pr);
      } else {
        const sorted = [...targets].sort((a, b) => Number(a.id) - Number(b.id));
        const publishRow = sorted[sorted.length - 1];
        const otherIds = sorted.slice(0, -1).map((t) => Number(t.id));
        if (otherIds.length > 0) {
          const dr = (await db
            .update(entity.table)
            .set(scalarsWithoutPub)
            .where(inArray(entity.table.id, otherIds))
            .returning()) as Record<string, any>[];
          updatedRows.push(...dr);
        }
        const pr = (await db
          .update(entity.table)
          .set(updateValues)
          .where(eq(entity.table.id, Number(publishRow.id)))
          .returning()) as Record<string, any>[];
        updatedRows.push(...pr);
      }
    } else {
      updatedRows = (await db
        .update(entity.table)
        .set(updateValues)
        .where(inArray(entity.table.id, targetIds))
        .returning()) as Record<string, any>[];
    }

    for (const [relName, relVal] of Object.entries(relations)) {
      await syncRelationLinks(entity.relations[relName], targetIds, relVal);
    }
    for (const [mediaField, mediaVal] of Object.entries(media)) {
      await syncMediaLinks(entity, targetIds, mediaField, mediaVal);
    }

    const preferred = updatedRows.find((r) => r.publishedAt) || updatedRows[0];
    const populateSpec = parsePopulate(query.populate) || "*";
    const [hydrated] = await hydrateRows(entity, [preferred], populateSpec, true);
    return { status: 200, body: { data: hydrated, meta: {} } };
  }

  // ---- DELETE ----
  if (upperMethod === "DELETE") {
    if (!idOrDocId) {
      return { status: 400, body: { data: null, error: { status: 400, message: "Missing record id" } } };
    }
    let targets: Record<string, any>[] = (await db
      .select()
      .from(entity.table)
      .where(eq(entity.table.documentId, idOrDocId))) as Record<string, any>[];

    if (targets.length === 0 && /^\d+$/.test(idOrDocId)) {
      const byId = (await db
        .select()
        .from(entity.table)
        .where(eq(entity.table.id, Number(idOrDocId)))) as Record<string, any>[];
      if (byId.length > 0 && byId[0].documentId) {
        targets = (await db
          .select()
          .from(entity.table)
          .where(eq(entity.table.documentId, byId[0].documentId))) as Record<string, any>[];
      } else {
        targets = byId;
      }
    }

    if (targets.length === 0) {
      return { status: 404, body: { data: null, error: { status: 404, message: "Not found" } } };
    }

    const targetIds = targets.map((t) => Number(t.id));
    const pool = getPool();
    for (const rel of Object.values(entity.relations)) {
      const tableMeta = (rel.linkTable as any)[Symbol.for("drizzle:Name")];
      await pool.query(`DELETE FROM "${tableMeta}" WHERE "${rel.srcCol}" = ANY($1::int[])`, [targetIds]);
    }
    await pool.query(
      `DELETE FROM files_related_mph WHERE related_type = $1 AND related_id = ANY($2::int[])`,
      [entity.relatedType, targetIds]
    );
    await db.delete(entity.table).where(inArray(entity.table.id, targetIds));

    return { status: 200, body: { data: rowToApi(entity, targets[0]), meta: {} } };
  }

  return { status: 405, body: { error: `Method ${upperMethod} not allowed` } };
}

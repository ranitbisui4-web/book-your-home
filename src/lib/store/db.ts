import fs from "fs";
import path from "path";
import type { CampusNestDB, AuditLog } from "./types";
import { createSeedDB } from "./seed";
import { generateId } from "@/lib/utils";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "campusnest.json");

// Global cache to keep fast & consistent across Next.js dev route bundles
const globalForDB = globalThis as unknown as {
  __campusNestDB?: CampusNestDB;
};

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDB(): CampusNestDB {
  if (globalForDB.__campusNestDB) {
    return globalForDB.__campusNestDB;
  }
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as CampusNestDB;
      globalForDB.__campusNestDB = parsed;
      return parsed;
    }
  } catch {
    // Fall back to fresh seed if file is corrupted
  }
  const seeded = createSeedDB();
  globalForDB.__campusNestDB = seeded;
  saveDB(seeded);
  return seeded;
}

export function saveDB(db: CampusNestDB): void {
  globalForDB.__campusNestDB = db;
  try {
    ensureDir();
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // On read-only serverless environments keep in-memory copy alive
  }
}

export function appendAuditLog(
  db: CampusNestDB,
  entry: Omit<AuditLog, "id" | "createdAt">
): void {
  db.auditLogs.unshift({
    ...entry,
    id: generateId("aud"),
    createdAt: new Date().toISOString()
  });
  if (db.auditLogs.length > 200) {
    db.auditLogs = db.auditLogs.slice(0, 200);
  }
}

export function resetDB(): CampusNestDB {
  const fresh = createSeedDB();
  saveDB(fresh);
  return fresh;
}

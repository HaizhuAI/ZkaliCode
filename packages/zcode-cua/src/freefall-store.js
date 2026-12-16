import { mkdirSync } from "node:fs";
import { isAbsolute, join } from "node:path";

export const defaults = Object.freeze({
  revision: 0,
  mode: "native",
  paused: false,
  screenshots: true,
  recording: false,
  limit: 20,
});
const modes = new Set(["native", "dry-run", "guide", "background"]);
const actions = new Set([
  "observe",
  "access",
  "click",
  "type",
  "focus",
  "scroll",
  "point",
  "stop",
  "other",
]);
const outcomes = new Set(["ok", "preview", "guide", "blocked", "failed"]);
const cutoff = () => Date.now() - 30 * 86400000;

function validate(p) {
  if (
    !p ||
    !Number.isSafeInteger(p.revision) ||
    p.revision < 0 ||
    !modes.has(p.mode) ||
    ![p.paused, p.screenshots, p.recording].every((v) => typeof v === "boolean") ||
    !Number.isInteger(p.limit) ||
    p.limit < 1 ||
    p.limit > 100
  )
    throw new Error("Invalid Freefall policy");
  return Object.fromEntries(Object.keys(defaults).map((k) => [k, p[k]]));
}

// 连接仅在宿主读写或 MCP 工作者首次访问时创建。两个进程通过同一行版本号对齐策略。
export function openJournal(directory) {
  if (!isAbsolute(directory)) throw new Error("Missing desktop data directory");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const db = new DatabaseSync(join(directory, "activity.sqlite"));
  try {
    db.exec("PRAGMA busy_timeout=750; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;");
    db.exec(
      "CREATE TABLE IF NOT EXISTS policy(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, run TEXT, action TEXT, mode TEXT, source TEXT, outcome TEXT, ms INTEGER, image INTEGER)",
    );
    db.prepare("INSERT OR IGNORE INTO policy VALUES(1,0,?)").run(JSON.stringify(defaults));
    const read = db.prepare("SELECT revision,value FROM policy WHERE id=1");
    const prune = db.prepare(
      "DELETE FROM activity WHERE at < ? OR id <= (SELECT max(id)-2000 FROM activity)",
    );
    const append = db.prepare(
      "INSERT INTO activity(at,run,action,mode,source,outcome,ms,image) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT revision FROM policy WHERE id=1)=?",
    );
    function policy() {
      const row = read.get();
      const p = validate(JSON.parse(row.value));
      if (row.revision !== p.revision) throw Error("Freefall policy conflict");
      return p;
    }
    return {
      policy,
      save(next) {
        const p = validate(next);
        const change = db
          .prepare("UPDATE policy SET revision=revision+1,value=? WHERE id=1 AND revision=?")
          .run(JSON.stringify({ ...p, revision: p.revision + 1 }), p.revision);
        if (!change.changes) throw Error("Freefall policy changed. Refresh.");
      },
      record(p, { run, action, source, outcome, ms, image }) {
        if (!p.recording) return;
        if (
          !actions.has(action) ||
          !outcomes.has(outcome) ||
          !["sdk", "freefall"].includes(source) ||
          !/^[0-9a-f-]{36}$/.test(run) ||
          !Number.isFinite(ms)
        )
          throw Error("Invalid activity");
        append.run(
          Date.now(),
          run,
          action,
          p.mode,
          source,
          outcome,
          Math.max(0, Math.round(ms)),
          Number(!!image),
          p.revision,
        );
        prune.run(cutoff());
      },
      snapshot() {
        prune.run(cutoff());
        const events = db
          .prepare("SELECT * FROM activity ORDER BY id DESC LIMIT 2000")
          .all()
          .map((r) => ({ ...r, image: !!r.image }));
        return { policy: policy(), events };
      },
      clear(throughId) {
        if (!Number.isSafeInteger(throughId) || throughId < 0)
          throw Error("Invalid history cursor");
        db.prepare("DELETE FROM activity WHERE id<=?").run(throughId);
      },
      close() {
        db.close();
      },
    };
  } catch (e) {
    db.close();
    throw e;
  }
}

export function freefallAdmin(directory) {
  function withJournal(change) {
    const db = openJournal(directory);
    try {
      change?.(db);
      return db.snapshot();
    } finally {
      db.close();
    }
  }
  return {
    async getFreefall() {
      return withJournal();
    },
    async updateFreefall(policy) {
      return withJournal((db) => db.save(policy));
    },
    async clearFreefall(throughId) {
      return withJournal((db) => db.clear(throughId));
    },
  };
}

import { resolveZCodeDataRoot } from "@zcode/shared/runtime-env";
import { homedir } from "node:os";
import { join } from "node:path";

export function getDefaultSessionDbPath(): string {
  return join(resolveZCodeDataRoot(process.env, homedir(), join), "cli", "db", "db.sqlite");
}

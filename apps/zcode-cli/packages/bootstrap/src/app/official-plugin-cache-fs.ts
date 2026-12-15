import { access, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { dirname, join, resolve, sep } from "node:path";

const DEFAULT_RETRY_DURATION_MS = 1_500;
const RETRY_DELAYS_MS = [25, 50, 100] as const;
const RETRY_ATTEMPTS_FIELD = "zcodeOfficialPluginCacheAttempts";
const TRANSIENT_ERROR_CODES = new Set(["EACCES", "EBUSY", "EEXIST", "ENOTEMPTY", "EPERM"]);

export interface OfficialPluginCacheRetryBudget {
  signal?: AbortSignal;
  deadlineAt: number;
  now: () => number;
  sleep: (delayMs: number) => void | Promise<void>;
}

export function createOfficialPluginCacheRetryBudget(input?: {
  signal?: AbortSignal;
  durationMs?: number;
  now?: () => number;
  sleep?: (delayMs: number) => void | Promise<void>;
}): OfficialPluginCacheRetryBudget {
  const now = input?.now ?? Date.now;
  return {
    signal: input?.signal,
    deadlineAt: now() + (input?.durationMs ?? DEFAULT_RETRY_DURATION_MS),
    now,
    sleep: input?.sleep ?? ((ms) => delay(ms, undefined, { signal: input?.signal })),
  };
}

export function isTransientOfficialPluginCacheFsError(
  error: unknown,
): error is NodeJS.ErrnoException {
  return (
    typeof error === "object" &&
    error !== null &&
    TRANSIENT_ERROR_CODES.has(String((error as NodeJS.ErrnoException).code))
  );
}

export function getOfficialPluginCacheRetryAttempts(error: unknown): number {
  if (typeof error !== "object" || error === null) return 1;
  const attempts = (error as Record<string, unknown>)[RETRY_ATTEMPTS_FIELD];
  return typeof attempts === "number" && Number.isFinite(attempts) ? attempts : 1;
}

export async function retryOfficialPluginCacheFs<T>(
  operation: () => T | Promise<T>,
  options?: {
    budget?: OfficialPluginCacheRetryBudget;
  },
): Promise<T> {
  const budget = options?.budget ?? createOfficialPluginCacheRetryBudget();
  let attempts = 0;
  while (true) {
    budget.signal?.throwIfAborted();
    attempts += 1;
    try {
      return await operation();
    } catch (error) {
      setRetryAttempts(error, attempts);
      const delayMs = RETRY_DELAYS_MS[attempts - 1];
      if (
        !isTransientOfficialPluginCacheFsError(error) ||
        delayMs === undefined ||
        budget.now() + delayMs > budget.deadlineAt
      ) {
        throw error;
      }
      await budget.sleep(delayMs);
    }
  }
}

export async function removeOfficialPluginCacheDirectory(
  path: string,
  budget = createOfficialPluginCacheRetryBudget(),
): Promise<void> {
  await retryOfficialPluginCacheFs(
    async () => {
      await rm(path, {
        force: true,
        maxRetries: 3,
        recursive: true,
        retryDelay: 25,
      });
    },
    { budget },
  );
}

export async function renameOfficialPluginCachePath(
  fromPath: string,
  toPath: string,
  budget: OfficialPluginCacheRetryBudget,
): Promise<void> {
  await retryOfficialPluginCacheFs(async () => await rename(fromPath, toPath), { budget });
}

export async function writeTextFileAtomicallyWithRetry(
  filePath: string,
  contents: string,
  budget: OfficialPluginCacheRetryBudget,
): Promise<void> {
  const temporaryPath = join(
    dirname(filePath),
    `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  try {
    await retryOfficialPluginCacheFs(async () => await writeFile(temporaryPath, contents), {
      budget,
    });
    await renameOfficialPluginCachePath(temporaryPath, filePath, budget);
  } catch (error) {
    try {
      await rm(temporaryPath, { force: true });
    } catch {
      // 清理临时文件失败不能覆盖真正的写入错误；下次启动会使用新的唯一临时文件。
    }
    throw error;
  }
}

function setRetryAttempts(error: unknown, attempts: number): void {
  if (typeof error !== "object" || error === null) return;
  try {
    Object.defineProperty(error, RETRY_ATTEMPTS_FIELD, {
      configurable: true,
      value: attempts,
      writable: true,
    });
  } catch {
    // 某些第三方错误对象可能被冻结；此时日志退回 attempts=1，不改变原始异常。
  }
}

/** 元数据用于成功准备的再验证；缺失或不可读时必须重新准备，不能复用历史成功。 */
export async function readOfficialPluginFileFacts(
  paths: readonly string[],
): Promise<string | undefined> {
  try {
    // 先后两次复核必须保留路径顺序，同批次的只读 stat 互不依赖。
    const facts = await Promise.all(
      paths.map(async (path) => {
        const info = await stat(path, { bigint: true });
        return [
          path,
          String(info.dev),
          String(info.ino),
          String(info.size),
          String(info.mtimeNs),
          String(info.ctimeNs),
          String(info.mode),
        ];
      }),
    );
    return JSON.stringify(facts);
  } catch {
    return undefined;
  }
}

// 单文件串行复制会阻塞冷启动。使用固定数量的 worker，并在失败后等已开始的文件
// 全部落定再返回，防止上层删除临时目录时仍有写入造成 ENOTEMPTY。
const STAGING_CONCURRENCY = 4;
export async function stagePluginFiles<T>(
  files: readonly T[],
  copy: (file: T) => Promise<void>,
): Promise<void> {
  const iterator = files.values();
  let failure: { error: unknown } | undefined;
  const worker = async () => {
    while (!failure) {
      const item = iterator.next();
      if (item.done) return;
      try {
        await copy(item.value);
      } catch (error) {
        failure ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(files.length, STAGING_CONCURRENCY) }, worker));
  if (failure) throw failure.error;
}

export async function collectOfficialPluginSourceFiles(
  rootPath: string,
  allowedTopLevelPaths: ReadonlySet<string>,
  signal?: AbortSignal,
): Promise<Array<{ mode: number; path: string; sourcePath: string }>> {
  const files = [];
  for await (const sourcePath of walkFiles(rootPath, allowedTopLevelPaths, 0, signal)) {
    const relativePath = sourcePath
      .slice(rootPath.length + 1)
      .split(sep)
      .join("/");
    if (!shouldIncludePluginFile(relativePath, allowedTopLevelPaths)) continue;
    signal?.throwIfAborted();
    const { mode } = await stat(sourcePath);
    signal?.throwIfAborted();
    files.push({ mode, path: relativePath, sourcePath });
  }
  return files.sort((left, right) => left.path.localeCompare(right.path));
}

async function* walkFiles(
  directory: string,
  allowedTopLevelPaths: ReadonlySet<string>,
  depth = 0,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  signal?.throwIfAborted();
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    signal?.throwIfAborted();
    if (shouldSkipDirectory(entry.name, depth, allowedTopLevelPaths)) continue;
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* walkFiles(fullPath, allowedTopLevelPaths, depth + 1, signal);
      continue;
    }
    if (entry.isFile()) yield fullPath;
  }
}

function shouldSkipDirectory(
  name: string,
  depth: number,
  allowedTopLevelPaths: ReadonlySet<string>,
): boolean {
  if (name === ".turbo" || name === "coverage" || name === ".venv" || name === "__pycache__") {
    return true;
  }
  return name === "node_modules" && !(depth === 0 && allowedTopLevelPaths.has(name));
}

function shouldIncludePluginFile(
  relativePath: string,
  allowedTopLevelPaths: ReadonlySet<string>,
): boolean {
  const segments = relativePath.split("/");
  if (segments.includes(".DS_Store") || segments.some((segment) => segment.endsWith(".pyc"))) {
    return false;
  }
  const [topLevel] = relativePath.split("/");
  return topLevel !== undefined && allowedTopLevelPaths.has(topLevel);
}

// 按发行目录顺序查找，避免 cwd 中的同名清单抢占随包资源。
export async function resolveFilesystemPluginRoot(
  baseDirs: readonly string[],
  rootCandidates: readonly string[],
  signal: AbortSignal,
): Promise<string | undefined> {
  for (const baseDir of baseDirs) {
    for (const relativePath of rootCandidates) {
      signal.throwIfAborted();
      const rootPath = resolve(baseDir, relativePath);
      if (await pathExists(join(rootPath, ".zcode-plugin", "plugin.json"))) return rootPath;
    }
  }
  return undefined;
}

// 源目录和缓存使用同一份必备文件校验。并发执行只读检查，按原顺序报告缺失项。
export async function findMissingPluginFiles(
  rootPath: string,
  paths: readonly string[] = [],
): Promise<string[]> {
  const found = await Promise.all(
    paths.map((path) => pathExists(join(rootPath, ...path.split("/")))),
  );
  return paths.filter((_, index) => !found[index]);
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** 读取 definition 声明的构建身份文件；旧构建没有该文件时按“无构建身份”比较，不阻断 seed。 */
export async function readOfficialPluginBuildIdentity(
  rootPath: string,
  definition: { buildIdentityPath?: string },
  signal: AbortSignal,
): Promise<string | undefined> {
  const relativePath = definition.buildIdentityPath;
  if (!relativePath) return undefined;
  try {
    return await readFile(join(rootPath, ...relativePath.split("/")), { encoding: "utf8", signal });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

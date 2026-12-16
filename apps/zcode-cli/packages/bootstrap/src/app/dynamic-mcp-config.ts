import { join } from "node:path";
import {
  createDynamicMcpConfigSource,
  type McpConfigurationSourceOptions,
} from "@zcode/adapters/mcp";
import { resolvePath, type ConfigResult } from "@zcode/adapters/config";
import { discoverWorkspaceHookConfigPathsAsync } from "@zcode/shared/workspace-hook-discovery";
import type { AgentRuntimeConfig } from "@zcode/core";
import type { Logger, McpServerConfig, PluginLoadOutcome } from "@zcode/contracts";
import type { ZCodeAppOptions } from "./types.js";
import { getPluginStorageRoot } from "./paths.js";
import {
  DEFAULT_ENABLED_OFFICIAL_PLUGIN_IDS,
  OFFICIAL_CUA_PLUGIN_ID,
  OFFICIAL_NODE_REPL_HOST_PLUGIN_ID,
} from "./official-plugin-definitions.js";
import { resolveBuiltInNodeReplMcpServers } from "./built-in-node-repl.js";
import { resolveEffectiveMcpConfiguration } from "../mcp-config.js";
import {
  injectNodeReplBrowserBroker,
  type NodeReplBrowserBroker,
} from "./node-repl-browser-broker.js";

export async function createAppMcpConfigurationSource(input: {
  options: ZCodeAppOptions;
  configResult: ConfigResult;
  runtimeFeatures: AgentRuntimeConfig["runtimeFeatures"];
  pluginOutcome: PluginLoadOutcome;
  builtInMcpServers: Record<string, McpServerConfig>;
  cliStorageRoot: string;
  workingDirectory: string;
  getNodeReplBrowserBroker?: () => NodeReplBrowserBroker | undefined;
  logger: Logger;
}) {
  const { options, workingDirectory, configResult } = input;
  // app（包括 fork）拥有自己的连接；借用 child 由 runtime 工厂装配，不经过此入口。
  const projectPaths = await discoverWorkspaceHookConfigPathsAsync({
    workingDirectory,
    explicitProjectConfigPath: options.projectConfigPath,
    includeMissing: true,
  });
  const userPath = options.skipUserConfig ? undefined : configResult.sources.user.path;
  const paths = projectPaths.map((ref) => ref.path);
  // MCP 的既有专用优先级是 user 覆盖 project，与配置来源标记无关。
  if (userPath) paths.push(userPath);
  const sourceOptions: McpConfigurationSourceOptions = {
    configPaths: paths,
    userConfigPath: userPath,
    fallbackPaths: {
      ...(userPath ? { [userPath]: join(resolvePath("~/"), ".agents", "mcp.json") } : {}),
      [join(workingDirectory, ".zcode", "config.json")]: join(
        workingDirectory,
        ".agents",
        "mcp.json",
      ),
    },
    pluginStorageRoot: options.pluginStorageRoot ?? getPluginStorageRoot(input.cliStorageRoot),
    pluginRoots: input.pluginOutcome.plugins,
    explicitServers: options.runtimeConfig?.mcp?.servers,
    workingDirectory,
    env: options.env,
    defaultEnabledPlugins: new Set(DEFAULT_ENABLED_OFFICIAL_PLUGIN_IDS),
    logger: input.logger,
    prepare(servers, pluginServers, enabled, officialRoots) {
      // 旧逻辑始终引用启动快照。运行中启用电脑控制时，已有浏览器宿主看得到 js
      // 却没有 SDK 根和权限凭据。按同一次加载的官方清单重建，保留其他内建服务。
      const builtInServers = { ...input.builtInMcpServers };
      let computerUse = input.runtimeFeatures?.computerUse === true;
      const plugins = input.pluginOutcome.plugins;
      const host = plugins.find(
        (p) => p.id === OFFICIAL_NODE_REPL_HOST_PLUGIN_ID && p.source === "official",
      );
      const cua = plugins.find((p) => p.id === OFFICIAL_CUA_PLUGIN_ID && p.source === "official");
      if (host && cua) {
        const active = officialRoots.get(cua.id) === cua.rootPath;
        // 初始状态一致时沿用调用方提供的内建集合，不能凭默认浏览器配置新增宿主。
        if (active !== computerUse) {
          delete builtInServers.node_repl;
          const live = resolveBuiltInNodeReplMcpServers({
            pluginOutcome: {
              plugins: plugins
                .filter((p) => p.source === "official")
                .map((p) =>
                  p.id === OFFICIAL_CUA_PLUGIN_ID ? { ...p, enabled: p === cua && active } : p,
                ),
            },
            workingDirectory,
          });
          Object.assign(builtInServers, live);
        }
        computerUse = active;
      }
      const effective = resolveEffectiveMcpConfiguration({
        enabled,
        servers,
        pluginServers,
        explicit: options.runtimeConfig?.mcp,
        builtInServers,
        computerUse: computerUse && !!builtInServers.node_repl,
      });
      const broker =
        effective.mcp.servers.node_repl?.type === "stdio"
          ? input.getNodeReplBrowserBroker?.()
          : undefined;
      return broker
        ? { ...effective.mcp, servers: injectNodeReplBrowserBroker(effective.mcp.servers, broker) }
        : effective.mcp;
    },
  };
  // 同一进程内输入相同的会话共用一组 watcher 与读盘结果；prepare 仍按会话执行。
  return options.mcpConfigSourceRegistry
    ? options.mcpConfigSourceRegistry.acquire(sourceOptions)
    : createDynamicMcpConfigSource(sourceOptions);
}

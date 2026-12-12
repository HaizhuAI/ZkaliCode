import { useEffect, useMemo } from "react";
import type { IClientScenesService } from "@zcode/services";
import {
  isClientScenesBusinessError,
  useClientScenesResource,
} from "@/hooks/useClientScenesResource.js";
import { logger } from "@/logger.js";
import {
  mapClientScenesToDraftSuggestedPromptItems,
  type DraftSuggestedPromptItem,
} from "@/v4/draftSuggestedPromptItems.js";

const ZKALICODE_SECURITY_DRAFT_PROMPTS: DraftSuggestedPromptItem[] = [
  {
    id: "zkali-code-audit",
    iconName: "shield-check",
    label: { cn: "代码漏洞审计", en: "Security Code Audit" },
    prompt: {
      cn: "对当前工作区执行源码安全审计，优先定位鉴权绕过、注入、SSRF、反序列化与敏感凭据泄露，并给出最小修复补丁。",
      en: "Run a source code security audit on the current workspace focusing on auth bypass, injection, SSRF, deserialization, and secret exposure, then propose minimal patches.",
    },
  },
  {
    id: "zkali-api-review",
    iconName: "scan-search",
    label: { cn: "API 鉴权核查", en: "API Auth Review" },
    prompt: {
      cn: "检查当前项目所有路由与中间件的认证、权限隔离（IDOR/越权）及 JWT/Session 校验链路，输出风险分级与修复方案。",
      en: "Inspect all routes and middleware for authentication, authorization isolation (IDOR/privilege escalation), and JWT/session verification flaws, then produce a prioritized remediation plan.",
    },
  },
  {
    id: "zkali-secret-scan",
    iconName: "key-round",
    label: { cn: "敏感凭据扫描", en: "Secret & Key Scan" },
    prompt: {
      cn: "使用 zkali_secret_scan 对当前工作区与配置文件执行硬编码密钥、Token 及敏感凭据排查，并生成脱敏治理建议。",
      en: "Use zkali_secret_scan to scan the workspace and configuration files for hardcoded keys, tokens, and leaked credentials, then summarize remediation steps.",
    },
  },
  {
    id: "zkali-hardening",
    iconName: "wrench",
    label: { cn: "安全加固修复", en: "Security Hardening" },
    prompt: {
      cn: "评估当前项目的依赖安全、输入校验、容器/K8s 安全基线与安全响应头配置，按优先级实施可验证的安全加固。",
      en: "Review dependency security, input validation, container/K8s baselines, and HTTP security headers in this project, then apply verifiable hardening fixes.",
    },
  },
];

export function useDraftSuggestedPromptItems({
  clientScenesService,
  rpcReady,
  workspaceKey,
}: {
  clientScenesService: IClientScenesService;
  rpcReady: boolean;
  workspaceKey: string;
}): DraftSuggestedPromptItem[] {
  const clientScenes = useClientScenesResource(clientScenesService, {
    enabled: rpcReady,
  });

  useEffect(() => {
    const error = clientScenes.error;
    if (!error) return;
    if (isClientScenesBusinessError(error)) {
      logger.warn("[v4-suggested-prompts] Client scenes 返回失败，使用网安默认推荐", {
        code: error.code,
        message: error.responseMessage,
        workspaceKey,
      });
      return;
    }
    logger.warn("[v4-suggested-prompts] Client scenes 请求失败，使用网安默认推荐", {
      error: error.message,
      workspaceKey,
    });
  }, [clientScenes.error, workspaceKey]);

  return useMemo(() => {
    const remoteItems = mapClientScenesToDraftSuggestedPromptItems(clientScenes.scenes);
    // 远端通用办公推荐（如 PPT/周报）不适合网安工作台，统一提供安全审计与加固场景快捷入口。
    if (
      remoteItems.length === 0 ||
      remoteItems.some((item) => /ppt|周报|闲时/i.test(item.label.cn ?? item.label.en ?? ""))
    ) {
      return ZKALICODE_SECURITY_DRAFT_PROMPTS;
    }
    return remoteItems;
  }, [clientScenes.scenes]);
}

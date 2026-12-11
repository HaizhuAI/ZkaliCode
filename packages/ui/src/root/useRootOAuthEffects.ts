import { useEffect } from "react";
import type {
  IPlatformService,
  OAuthProviderId,
  OAuthSessionCallbackResult,
  UserInfo,
} from "@zcode/shared";
import type { IServiceAccessor } from "@zcode/services";
import type { ModelProviderFamilyConnectionSelection } from "@/lib/modelProviderFamilyConnectionSelection.js";

export { refreshRestoredOAuthProviderFamilyAfterStartup } from "@/root/oauthProviderFamilySelectionRefresh.js";

export async function handleOAuthCallbackSuccess(_params: {
  result: OAuthSessionCallbackResult;
  platform: Pick<IPlatformService, "reportTelemetryEvent">;
  refreshLatestModelProviderFamilySelection?: (
    provider: OAuthProviderId,
  ) => Promise<ModelProviderFamilyConnectionSelection | null>;
  refreshAppSettings?: () => Promise<void>;
  refreshProviderState: () => Promise<void>;
  setUser: (user: UserInfo | null) => void;
  setOAuthError: (error: string | null) => void;
}) {
  // ZkaliCode 已剥离 ZCode 云端 OAuth 账号体系，保留导出签名以兼容共享调用点。
}

export function useRootOAuthEffects({
  platform,
  setUser,
  setIsRestoringOAuthSession,
  setOAuthError,
  setOAuthPollingActive,
}: {
  accountIntentKey: string;
  platform: IPlatformService;
  services: IServiceAccessor;
  refreshProviderState: () => Promise<void>;
  refreshAppSettings?: () => Promise<void>;
  setUser: (user: UserInfo | null) => void;
  setIsRestoringOAuthSession: (restoring: boolean) => void;
  setOAuthError: (error: string | null) => void;
  oauthPollingActive: boolean;
  setOAuthPollingActive: (active: boolean) => void;
  markOAuthSuccess: (provider?: OAuthProviderId) => void;
  onReauthenticationRequired: () => void;
}) {
  useEffect(() => {
    // ZkaliCode 自主运行：零云端登录恢复、零 OAuth 轮询，仅通知宿主渲染进程就绪。
    setUser(null);
    setOAuthError(null);
    setOAuthPollingActive(false);
    setIsRestoringOAuthSession(false);
    platform.notifyRendererReady();
  }, [platform, setIsRestoringOAuthSession, setOAuthError, setOAuthPollingActive, setUser]);
}

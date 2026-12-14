import { useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button.js";
import { Switch } from "@/components/ui/switch.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";

export interface GwAccount {
  id: string;
  label?: string;
  type?: string;
  proxy?: string | null;
  enabled: boolean;
  models?: string[];
  syncedAt?: number;
  health?: { cooldownUntil?: number };
}

type Result = {
  ok?: boolean;
  ms?: number;
  model?: string;
  models?: string[];
  error?: string;
  status?: number;
};
type Response = { ok: boolean; status: number; body?: unknown; error?: string };
type Props = {
  account: GwAccount;
  provider: string;
  disabled: boolean;
  busy: string | null;
  act: (key: string, func: () => Promise<unknown>) => Promise<void>;
  request: (method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) => Promise<Response>;
};

export function AllinAccountRow({ account, provider, disabled, busy, act, request }: Props) {
  const { intl } = useZCodeIntl();
  const text = (name: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id: "settings.allinGw." + name }, values);
  const [selected, setSelected] = useState("");
  const [custom, setCustom] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const models = account.models ?? [];
  const model = models.includes(selected) ? selected : models[0];
  const target = "/admin/accounts/" + encodeURIComponent(account.id);
  const locked = busy !== null;
  const active = !disabled && account.enabled;
  const isBuddy = provider === "workbuddy" || provider === "workbuddy-ai";
  const syncKey = "sync:" + account.id;
  const testKey = "test:" + account.id;
  const showResult = (response: Response, testing: boolean) => {
    const data = response.body as Result | undefined;
    const ok = response.ok && data?.ok === true;
    const code = data?.error ?? response.error ?? "connection_failed";
    const known = [
      "login_required",
      "access_denied",
      "rate_limit",
      "endpoint_not_found",
      "model_unavailable",
      "empty_response",
      "empty_catalog",
      "sdk_missing",
      "manual_models",
      "timeout",
      "upstream_error",
      "request_rejected",
      "provider_unavailable",
      "account_missing",
    ];
    const message = ok
      ? testing
        ? (data.model ?? model) + " · " + (data.ms ?? "—") + " ms"
        : text("synced", { count: data.models?.length ?? 0 })
      : text(known.includes(code) ? code : "connection_failed") +
        (data?.status ? " · HTTP " + data.status : "");
    setResult({ ok, message });
  };
  const run = (key: string, fn: () => Promise<Response>, testing = false) => {
    setResult(null);
    void act(key, async () => showResult(await fn(), testing));
  };
  return (
    <div className="space-y-2 rounded-xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-ui-base font-medium text-foreground">
            {account.label || account.id}
          </div>
          <div className="text-ui-sm text-foreground-subtle">
            {(account.health?.cooldownUntil ?? 0) > Date.now()
              ? text("accountCooling")
              : account.syncedAt
                ? text("live")
                : text("configured")}
            {" · "}
            {text("modelCount", { count: models.length })}
          </div>
        </div>
        <Switch
          checked={account.enabled}
          aria-label={text("accountEnabled")}
          disabled={locked}
          onCheckedChange={(enabled) =>
            void act("toggle:" + account.id, () => request("PATCH", target, { enabled }))
          }
        />
        <Button
          type="button"
          size="icon-md"
          variant="ghost"
          disabled={locked}
          aria-label={text("delete")}
          onClick={() => void act("delete:" + account.id, () => request("DELETE", target))}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          data-testid="allin-model"
          aria-label={text("model")}
          disabled={!active || locked || !model}
          className="h-8 min-w-0 max-w-full flex-[1_1_10rem] rounded-lg border border-border bg-input px-2 text-ui-sm text-foreground"
          value={model ?? ""}
          onChange={(event) => {
            setSelected(event.target.value);
            setResult(null);
          }}
        >
          {!model && <option value="">{text("empty_catalog")}</option>}
          {models.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="lg"
            variant="outline"
            data-testid="allin-sync"
            disabled={!active || locked}
            onClick={() =>
              run(syncKey, () =>
                request("POST", "/admin/providers/" + provider + "/probe", {
                  accountId: account.id,
                }),
              )
            }
          >
            <RefreshCw
              className={busy === syncKey ? "size-3.5 motion-safe:animate-spin" : "size-3.5"}
            />
            {text("sync")}
          </Button>
          <Button
            type="button"
            size="lg"
            data-testid="allin-test"
            disabled={!active || locked || !model}
            onClick={() => run(testKey, () => request("POST", target + "/test", { model }), true)}
          >
            {busy === testKey ? text("testing") : text("test")}
          </Button>
        </div>
      </div>
      {!isBuddy && (
        <details className="text-ui-sm text-foreground-subtle">
          <summary className="cursor-pointer">{text("manualModels")}</summary>
          <div className="mt-2 flex gap-2">
            <input
              aria-label={text("manualModels")}
              placeholder={text("modelIds")}
              className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-input px-2 text-ui-sm"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={!active || locked || !custom.trim()}
              onClick={() =>
                void act("custom:" + account.id, async () => {
                  const ids = custom.trim().split(/[,，\s]+/u);
                  const res = await request("PATCH", target, { models: ids });
                  if (res.ok) {
                    setSelected(ids[0] ?? "");
                    setCustom("");
                    setResult(null);
                  } else showResult(res, false);
                })
              }
            >
              {text("apply")}
            </Button>
          </div>
        </details>
      )}
      {result && (
        <p
          role="status"
          className={
            result.ok
              ? "break-words text-ui-sm text-zk-emerald"
              : "break-words text-ui-sm text-destructive-surface-foreground"
          }
        >
          {result.message}
        </p>
      )}
    </div>
  );
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { sameProviderDiscoveryConnection, type ProviderConfigObject, type ProviderSettingsFacade, type ProviderSettingsView } from "@zcode/provider";
import {
  createProviderSettingsService,
  discoverProviderModelIds,
  modelCatalogUrl,
  parseDiscoveredModelIds,
} from "../src/model-provider/providerFacadeServices.js";

function config(
  type: NonNullable<ProviderConfigObject["api"]>["type"],
  baseUrl: string,
): ProviderConfigObject {
  return {
    api: { type, baseUrl },
    access: { type: "api-key", apiKey: "test-key" },
  };
}

test("model catalog URL respects OpenAI and Anthropic API roots", () => {
  assert.equal(
    modelCatalogUrl(
      config(
        "openai-chat-completions",
        "https://api.example/v1/chat/completions",
      ),
    ).href,
    "https://api.example/v1/models",
  );
  assert.equal(
    modelCatalogUrl(config("openai-responses", "https://api.example/v1")).href,
    "https://api.example/v1/models",
  );
  assert.equal(
    modelCatalogUrl(config("anthropic-messages", "https://api.example")).href,
    "https://api.example/v1/models",
  );
  assert.equal(
    modelCatalogUrl(
      config("anthropic-messages", "https://api.example/v1/messages"),
    ).href,
    "https://api.example/v1/models",
  );
  for (const url of [
    "http://example.com/v1",
    "https://user:secret@example.com/v1",
    "https://api.example/v1?token=secret",
  ])
    assert.throws(() => modelCatalogUrl(config("openai-responses", url)));
});

test("model catalog accepts distinct available IDs and rejects empty catalogs", () => {
  assert.deepEqual(
    parseDiscoveredModelIds({
      data: [
        { id: " new " },
        { id: "new" },
        { id: "old", disabled: true },
        { id: "-bad" },
        { id: "other" },
      ],
    }),
    ["new", "other"],
  );
  assert.throws(
    () => parseDiscoveredModelIds({ data: [] }),
    /No available models/,
  );
});

test("model discovery keeps credentials on the authorized request and bounds the response", async () => {
  const observed: {
    url?: string;
    headers?: HeadersInit;
    redirect?: RequestRedirect;
  } = {};
  const ids = await discoverProviderModelIds(
    config("anthropic-messages", "http://127.0.0.1:9000/v1"),
    async (input, init) => {
      observed.url = String(input);
      observed.headers = init?.headers;
      observed.redirect = init?.redirect;
      return new Response(JSON.stringify({ data: [{ id: "claude" }] }));
    },
  );
  assert.deepEqual(ids, ["claude"]);
  assert.equal(observed.url, "http://127.0.0.1:9000/v1/models");
  assert.equal(observed.redirect, "error");
  assert.equal(
    (observed.headers as Record<string, string>)["x-api-key"],
    "test-key",
  );
  await assert.rejects(
    discoverProviderModelIds(
      config("openai-responses", "https://api.example/v1"),
      async () => new Response("x".repeat(1024 * 1024 + 1)),
    ),
    /too large/,
  );
});


test("discovery imports missing models through Host and rejects stale connection responses", async () => {
  const original = config("openai-responses", "https://api.example/v1");
  let view = {
    revision: 1,
    providers: [{ providerId: "custom", enabled: true, effectiveConfig: original, models: [{ modelId: "old" }] }],
  } as unknown as ProviderSettingsView;
  const added: string[] = [];
  let releaseFetch: ((value: Response) => void) | undefined;
  let started: (() => void) | undefined;
  const fetchStarted = new Promise<void>((resolve) => { started = resolve; });
  const facade = {
    getView: () => view,
    waitForProviderOperations: async () => {},
    addPersonalModel: async (_provider: string, modelId: string) => {
      added.push(modelId);
      view = { ...view, providers: [{ ...view.providers[0]!, models: [...view.providers[0]!.models, { modelId }] }] } as ProviderSettingsView;
      return view;
    },
  } as unknown as ProviderSettingsFacade;
  const service = createProviderSettingsService(facade, async () => {}, undefined, async () => {
    started?.();
    return new Promise<Response>((resolve) => { releaseFetch = resolve; });
  });
  const pending = service.discoverAndImportModels("custom");
  await fetchStarted;
  view = { ...view, providers: [{ ...view.providers[0]!, effectiveConfig: config("openai-responses", "https://other.example/v1") }] } as ProviderSettingsView;
  releaseFetch?.(new Response(JSON.stringify({ data: [{ id: "new" }] })));
  await assert.rejects(pending, /connection changed/);
  assert.deepEqual(added, []);

  const fresh = createProviderSettingsService(facade, async () => {}, undefined, async () =>
    new Response(JSON.stringify({ data: [{ id: "old" }, { id: "new" }, { id: "new" }] })),
  );
  const result = await fresh.discoverAndImportModels("custom");
  assert.equal(result.imported, 1);
  assert.deepEqual(added, ["new"]);
});


test("connection guard detects endpoint, credential and enablement changes", () => {
  const original = config("openai-chat-completions", "https://api.example/v1");
  const expected = { enabled: true, api: original.api, access: original.access };
  const current = (effectiveConfig: ProviderConfigObject, enabled = true) =>
    ({ enabled, effectiveConfig }) as ProviderSettingsView["providers"][number];
  assert.equal(sameProviderDiscoveryConnection(current(original), expected), true);
  assert.equal(sameProviderDiscoveryConnection(current(config("openai-chat-completions", "https://other.example/v1")), expected), false);
  assert.equal(sameProviderDiscoveryConnection(current({ ...original, access: { type: "api-key", apiKey: "new-key" } }), expected), false);
  assert.equal(sameProviderDiscoveryConnection(current(original, false), expected), false);
});

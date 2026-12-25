import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProviderConfigObject } from "@zcode/provider";
import {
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

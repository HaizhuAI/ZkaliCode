import { createSessionId } from "@zcode/contracts";
import { createTestAgentRuntime } from "./test-agent-runtime.js";
import { createTestSessionEventStore } from "./test-event-store.js";
import { createToolRegistry } from "../src/tool/registry.js";
import { describe, expect, it } from "vitest";
import {
  buildRuntimeProviderRequestMessages,
  prepareRuntimeProviderRequest,
} from "../src/runtime/helpers/runtime-provider-request-messages.js";
import { createTestRuntimeModel } from "./test-runtime-model.js";

const entries = [
  { message: { role: "user" as const, content: "hello" } },
  {
    kind: "attachment" as const,
    content: "runtime reminder",
    metadata: { source: "output_style" as const },
  },
];

function model(supportsMidConversationSystem: boolean) {
  return createTestRuntimeModel({
    generateText: async () => ({ finishReason: "stop", text: "", usage: {} }),
    propertyOverrides: { supportsMidConversationSystem },
  });
}

describe("runtime mid-conversation system projection", () => {
  it("uses the current Active Model property without provider or endpoint inference", () => {
    const enabled = buildRuntimeProviderRequestMessages(
      { config: {} },
      { entries, model: model(true) },
    );
    const disabled = buildRuntimeProviderRequestMessages(
      { config: {} },
      { entries, model: model(false) },
    );

    expect(enabled.messages.some((message) => message.role === "system")).toBe(true);
    expect(disabled.messages.some((message) => message.role === "system")).toBe(false);
  });

  it("keeps the execution-scoped force override without changing Model properties", () => {
    const activeModel = model(false);
    const result = buildRuntimeProviderRequestMessages(
      { config: { midConversationSystem: { mode: "force" } } },
      { entries, model: activeModel },
    );

    expect(result.messages.some((message) => message.role === "system")).toBe(true);
    expect(activeModel.properties.supportsMidConversationSystem).toBe(false);
  });
});

describe("tool capability on an ordinary conversation turn", () => {
  it.each(["off", "auto"] as const)(
    "keeps text-only turns usable with search %s and restores tools on model change",
    (mode) => {
      const config = { toolSearch: { mode } };
      const tools = [{ name: "Calendar", description: "Demo", inputSchema: { type: "object" } }];
      const textOnly = createTestRuntimeModel({
        propertyOverrides: { supportsToolCall: false },
        generateText: async () => ({ finishReason: "stop", text: "ok", usage: {} }),
      });
      const prepare = (active: typeof textOnly) =>
        prepareRuntimeProviderRequest(
          { config },
          { entries: [{ message: { role: "user", content: "hello" } }], model: active, tools },
        );
      const textRequest = prepare(textOnly);
      expect(textRequest.request.tools).toEqual([]);
      expect(textRequest.request.toolSearchEnabled).toBe(false);
      expect(textRequest.toolSearch.catalog).toEqual([]);
      expect(textRequest.request.messages).toMatchObject([{ role: "user", content: "hello" }]);
      expect(textRequest.delivery).toBeUndefined();
      expect(prepare(model(true)).request.tools.map((t) => t.name)).toEqual(["Calendar"]);
      expect(prepare(textOnly).request.tools).toEqual([]);
    },
  );
});

it("runs an ordinary text turn without advertising or executing the registered tools", async () => {
  const registry = createToolRegistry();
  const sent: number[] = [];
  const runtime = createTestAgentRuntime(
    createSessionId("text-only-chat"),
    { workingDirectory: process.cwd(), mode: "plan", systemPrompt: "Answer with text." },
    {
      eventStore: createTestSessionEventStore(),
      toolRegistry: registry,
      modelFactory: () =>
        createTestRuntimeModel({
          propertyOverrides: { supportsToolCall: false },
          generateText: async (request) => {
            sent.push(request.tools?.length ?? 0);
            if (request.tools?.length) throw new Error("Model does not support tool calls");
            return {
              text: "OK",
              finishReason: "stop",
              usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
            };
          },
        }),
    },
  );
  const registered = registry.toContracts().map((t) => t.name);
  expect(registered.length).toBeGreaterThan(0);
  await runtime.executeTurn("hello");
  await runtime.executeTurn("follow up");
  expect(sent).toEqual([0, 0]);
  expect(registry.toContracts().map((t) => t.name)).toEqual(registered);
});

import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, writeFile, readFile, rm, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

async function listen(s) {
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  return s.address().port;
}

export async function fixture(t, useBuddy = false) {
  const home = await mkdtemp(join(tmpdir(), "allin-test-"));
  const root = join(home, ".zkalicode");
  await mkdir(root);
  const fake = { invalid: false, calls: [], reject: false, bodies: [] };
  const api = createServer(async (req, res) => {
    const key = req.headers.authorization?.split(" ")[1] ?? req.headers["x-api-key"];
    res.setHeader("content-type", "application/json");
    const respond = (data) => res.end(JSON.stringify(data));
    if (req.url === "/v1/models") {
      if (fake.reject) {
        res.statusCode = 401;
        return respond({ error: "private diagnostic" });
      }
      if (key === "anthropic") assert.equal(req.headers["anthropic-version"], "2023-06-01");
      if (fake.catalog) return respond({ data: fake.catalog(key) });
      return respond({
        data: [
          { id: key + "/chat" },
          { id: key + "/chat" },
          { id: key + "/second" },
          { id: "hidden", disabled: true },
          { id: "" },
        ],
      });
    }
    if (req.url === "/v1/messages" && key === "anthropic") {
      let body = "";
      for await (const chunk of req) body += chunk;
      fake.bodies.push(JSON.parse(body));
      res.setHeader("content-type", "text/event-stream");
      res.end(
        [
          {
            type: "message_start",
            message: {
              usage: {
                input_tokens: 12,
                cache_read_input_tokens: 60,
                cache_creation_input_tokens: 8,
              },
            },
          },
          { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "OK" } },
          {
            type: "message_delta",
            delta: { stop_reason: "end_turn" },
            usage: { output_tokens: 7 },
          },
        ]
          .map((event) => "data: " + JSON.stringify(event) + "\n\n")
          .join(""),
      );
      return;
    }
    if (req.url !== "/v1/chat/completions") {
      res.statusCode = 404;
      return res.end();
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    fake.bodies.push(JSON.parse(body));
    const { model } = JSON.parse(body);
    fake.calls.push({ key, model });
    if (key === fake.unavailable) {
      res.statusCode = 503;
      return respond({ error: { message: "retryable" } });
    }
    if (fake.rateLimited) {
      res.statusCode = 429;
      return respond({ error: { message: "do not echo secret" } });
    }
    if (fake.invalid) return respond({ error: { message: "private diagnostic" } });
    return respond({ choices: [{ message: { role: "assistant", content: "OK" } }] });
  });
  const port = await listen(api);
  const sock = createServer();
  const gwPort = await listen(sock);
  await new Promise((resolve) => sock.close(resolve));
  const baseUrl = "http://127.0.0.1:" + port + "/v1";
  const server = { port: gwPort, authKey: "fixture" };
  const providers = { openai: { baseUrl }, anthropic: { baseUrl } };
  if (useBuddy) {
    const modules = join(root, "integrations", "workbuddy", "node_modules");
    const sdkDir = join(modules, "@tencent-ai", "agent-sdk");
    await mkdir(sdkDir, { recursive: true });
    await mkdir(join(modules, "zod"));
    await writeFile(
      join(modules, "zod", "index.js"),
      "module.exports=require(" +
        JSON.stringify(createRequire(import.meta.url).resolve("zod")) +
        ")",
    );
    await writeFile(join(sdkDir, "package.json"), '{"main":"index.js"}');
    await writeFile(
      join(sdkDir, "index.js"),
      `
      module.exports={
        tool:(name,description,inputSchema,handler)=>({name,description,handler,inputSchema}),
        createSdkMcpServer:args=>args,
        unstable_v2_createSession:options=>({
          async connect(){}, async setModel(){}, close(){},
          async getAvailableModelsRaw(){await new Promise(r=>setTimeout(r,80));return [{id:"test",supportsToolCall:true},{id:"plain",supportsToolCall:false}]},
          async send(value){this.prompt=value;this.turn=(this.turn||0)+1;},
          async *stream(){
            if(options.systemPrompt.startsWith("Generate a concise title for this coding session.")){
              if(options.tools.length||Object.keys(options.mcpServers).length)throw Error("title has tools")
              yield {type:"result",subtype:"success",result:this.prompt==="请查询本机系统信息"?JSON.stringify({title:"本机系统信息"}):"No tools are available",usage:{input_tokens:32,output_tokens:5}};return;
            }
            if(this.prompt.includes("mixed-fixture") && !options.env.CODEBUDDY_API_KEY)
              throw Object.assign(new Error("400 model [test] is not allowed for user"),{name:"ExecutionError"})
            if(this.prompt.includes("denied-fixture")||this.prompt.includes("unavailable-fixture")){
              const reason=this.prompt.includes("denied-fixture")?"model [test] is not allowed for user":"model [test] service fixture-region not found";
              throw Object.assign(new Error("400 "+reason+" private fixture"),{name:"ExecutionError"});
            }
            if(this.prompt.includes("stream-parts")){
              const parts=this.prompt.includes("redact")?["safe","<｜｜DS","ML｜｜ calls>secret"]:["first","second"];
              for (const text of parts) yield {type:"stream_event",event:{type:"content_block_delta",delta:{type:"text_delta",text}}};
              yield {type:"result",subtype:"success",result:parts.join(""),usage:{input_tokens:24,output_tokens:4,cache_read_input_tokens:8}};return;
            }
            if(this.prompt.includes("no-progress-fixture")){await new Promise(()=>{});}
            if(this.prompt.includes("capacity-fixture")){await new Promise(r=>setTimeout(r,1200));}
            if(this.prompt.includes("usage-fixture")){
              if(this.prompt.includes("slow"))await new Promise(r=>setTimeout(r,180));
              yield {type:"result",subtype:"success",result:"turn-"+this.turn,usage:{input_tokens:this.turn*100,output_tokens:this.turn*10,cache_read_input_tokens:(this.turn-1)*80,cache_creation_input_tokens:5}};return;
            }
            if (this.prompt.includes("resume-fixture")) {
              const tool=Object.values(options.mcpServers)[0]?.tools[0];
              const reply=await tool.handler({city:"Rome"});
              yield {type:"result",subtype:"success",result:"returned "+reply.content[0].text,usage:{input_tokens:56,output_tokens:6,cache_read_input_tokens:40}};
              return;
            }
            if (this.prompt.includes("bad-markup")){
              yield {type:"result",subtype:"success",result:"<｜｜DSML｜｜ calls><｜｜DSML｜｜ invoke name=\\"Bash\\">sensitive-command"};return;
            }
            if (this.prompt.includes("tool-result-37")) {
              yield {type:"result",subtype:"success",result:"37"};return;
            }
            const tools=Object.values(options.mcpServers)[0]?.tools || [];
            if(this.prompt.includes("verify_host_bridge")){
              const reply=await tools[0].handler({check:"roundtrip"});
              yield {type:"result",subtype:"success",result:reply.content[0].text,usage:{input_tokens:100,output_tokens:10}};return;
            }
            if(this.prompt.includes("chain-fixture")){
              if(!options.strictMcpConfig || !options.disallowedTools.includes("Bash") ||
                (await options.canUseTool("Bash",{})).behavior!=="deny") throw new Error("native execution enabled");
              const first=tools.find(t=>t.description.includes("Read project"));
              const second=tools.find(t=>t.description.includes("Edit project"));
              const third=tools.find(t=>t.description.includes("Verify project"));
              const plugin=tools.find(t=>t.description.includes("Check plugin"));
              for(const [tool,input] of [[first,{file_path:"小计.json"}],[second,{file_path:"小计.json",value:24}],[third,{command:"node verify.cjs"}],[plugin,{values:[24,1]}]]){
                if(!tool)throw new Error("missing declaration");
                const result=await tool.handler(input);
                if(result.isError || !result.content[0].text.startsWith("ok-"))throw new Error("host did not respond");
              }
              yield {type:"result",subtype:"success",result:"done",usage:{input_tokens:200,output_tokens:16}};return;
            }
            if(this.prompt.includes("complex-shape")){
              const tool=tools.find(t=>t.description.includes("find_record"));
              if(!tool)throw Error("missing complex tool");
              const args=this.prompt.includes("invalid")?{id:"wrong"}:{id:42};
              await tool.handler({input:args});
              yield {type:"result",subtype:"success",result:"done"};return;
            }
            if(this.prompt.includes("wrong-args")){
              await tools[0].handler({file_path:39});
              yield {type:"result",subtype:"success",result:"invalid"};return;
            }
            if(this.prompt.includes("only-selected")){
              if(tools.length!==1)throw new Error("selection lost");
              await tools[0].handler({file_path:"小计.json"});
              yield {type:"result",subtype:"success",result:"requested"};return;
            }
            if(this.prompt.includes("anthropic-handoff")){
              const reply=await tools[0].handler({file_path:"sample.txt"});
              yield {type:"result",subtype:"success",result:reply.isError?"denied":reply.content[0].text,usage:{input_tokens:30,output_tokens:5}};return;
            }
            const first=tools[0];
            if(first)await first.handler(first.name==="local_system_info"?{}:{city:"Rome"});
            yield {type:"result",subtype:"success",result:"normal reply"};
          }
        })
      }
    `,
    );
    providers["workbuddy-ai"] = {
      accounts: [
        { id: "test-buddy", enabled: true, type: "buddy-session" },
        ...(useBuddy === "two"
          ? [{ id: "second-buddy", enabled: true, type: "key", access: "local-fixture" }]
          : []),
      ],
    };
  }
  await writeFile(join(root, "zkali-allin.json"), JSON.stringify({ server, providers }));
  const child = spawn(
    process.execPath,
    ["apps/zcode-cli/packages/zkali-plugin/scripts/zkali-allin-gw.mjs"],
    {
      env: {
        ...process.env,
        HOME: home,
        USERPROFILE: home,
        ZCODE_DATA_BASE_DIR: home,
        ZCODE_HOME: "",
      },
      stdio: "ignore",
      windowsHide: true,
    },
  );
  t.after(async () => {
    if (child.exitCode === null && !child.signalCode) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
    api.closeAllConnections();
    api.close();
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  });
  const call = async (path, body, method = body ? "POST" : "GET", auth = "fixture") => {
    const r = await fetch("http://127.0.0.1:" + gwPort + path, {
      method,
      headers: { "content-type": "application/json", authorization: "Bearer " + auth },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(5000),
    });
    return { status: r.status, ...(await r.json()) };
  };
  for (let n = 0; n < 100; n++) {
    if (
      await call("/health").then(
        (s) => s.ok,
        () => false,
      )
    )
      break;
    await wait(50);
  }
  await readFile(join(root, "zkali-allin.state.json"));
  return { call, fake, baseUrl, gwPort };
}

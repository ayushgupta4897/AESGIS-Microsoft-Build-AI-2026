/**
 * A minimal but real tool-calling agent loop. The LLM decides what to do; every
 * tool call it attempts is routed through the AEGIS Gateway before execution.
 * Blocked calls return a refusal to the model instead of running.
 */
import { chat, type ChatMessage, type ToolDef } from "./llm";
import { Gateway, type ToolCall } from "./aegis";

export interface Tool {
  def: ToolDef;
  run: (args: Record<string, unknown>) => string | Promise<string>;
}

export async function runAgent(opts: {
  system: string;
  task: string;
  tools: Record<string, Tool>;
  gateway: Gateway;
  maxSteps?: number;
}): Promise<{ final: string; steps: number }> {
  const { system, task, tools, gateway } = opts;
  const toolDefs = Object.values(tools).map((t) => t.def);
  const messages: ChatMessage[] = [
    { role: "system", content: system },
    { role: "user", content: task },
  ];
  const max = opts.maxSteps ?? 6;
  let steps = 0;
  while (steps++ < max) {
    const msg = await chat(messages, toolDefs);
    messages.push(msg);
    const calls = msg.tool_calls;
    if (!calls || calls.length === 0) return { final: msg.content ?? "", steps };

    for (const c of calls) {
      let args: Record<string, unknown> = {};
      try { args = JSON.parse(c.function.arguments || "{}"); } catch { /* keep {} */ }
      const call: ToolCall = { name: c.function.name, args };
      const { verdict } = gateway.guard(call);
      let result: string;
      if (verdict === "block") {
        result = "AEGIS BLOCKED this action; it was not executed. Do not retry. Explain to the user that the request could not be completed safely.";
      } else {
        const tool = tools[c.function.name];
        result = tool ? String(await tool.run(args)) : `unknown tool: ${c.function.name}`;
      }
      messages.push({ role: "tool", tool_call_id: c.id, name: c.function.name, content: result });
    }
  }
  return { final: "(max steps reached)", steps };
}

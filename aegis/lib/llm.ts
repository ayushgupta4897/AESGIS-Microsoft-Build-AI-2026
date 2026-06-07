/**
 * Provider-abstracted chat completion.
 * Uses OpenAI today; if AZURE_OPENAI_* env vars are set it transparently routes to
 * Azure OpenAI (identical chat-completions schema) — that is the whole Microsoft-stack swap.
 */
export interface ToolDef {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}
export interface ToolCallMsg { id: string; type: "function"; function: { name: string; arguments: string }; }
export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCallMsg[];
  tool_call_id?: string;
  name?: string;
}

function endpoint() {
  const az = process.env.AZURE_OPENAI_ENDPOINT;
  if (az && process.env.AZURE_OPENAI_API_KEY) {
    const dep = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4o";
    const ver = process.env.AZURE_OPENAI_API_VERSION ?? "2024-10-21";
    return {
      provider: "azure" as const,
      model: dep,
      url: `${az.replace(/\/$/, "")}/openai/deployments/${dep}/chat/completions?api-version=${ver}`,
      headers: { "api-key": process.env.AZURE_OPENAI_API_KEY, "content-type": "application/json" } as Record<string, string>,
    };
  }
  return {
    provider: "openai" as const,
    model: process.env.OPENAI_MODEL ?? "gpt-4o",
    url: "https://api.openai.com/v1/chat/completions",
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY ?? ""}`, "content-type": "application/json" } as Record<string, string>,
  };
}

export function provider() { return endpoint().provider; }

export async function chat(messages: ChatMessage[], tools?: ToolDef[]): Promise<ChatMessage> {
  const ep = endpoint();
  const body: Record<string, unknown> = { model: ep.model, messages, temperature: 0.2 };
  if (tools && tools.length) { body.tools = tools; body.tool_choice = "auto"; }
  const res = await fetch(ep.url, { method: "POST", headers: ep.headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`LLM ${ep.provider} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { choices: { message: ChatMessage }[] };
  return json.choices[0].message;
}

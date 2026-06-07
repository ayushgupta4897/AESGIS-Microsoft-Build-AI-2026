/**
 * Azure AI Content Safety — Prompt Shields.
 * Detects direct + indirect (document) prompt-injection. This is the Microsoft-stack
 * detection layer of the Injection Canary. Fail-safe: if not configured or the call
 * errors, it returns no-attack and AEGIS falls back to its own heuristic screen.
 *
 * Docs: POST {endpoint}/contentsafety/text:shieldPrompt?api-version=2024-09-01
 *       header  Ocp-Apim-Subscription-Key: <key>
 *       body    { userPrompt: string, documents: string[] }
 */
export interface ShieldResult {
  configured: boolean;
  attack: boolean;
  source?: "user" | "document";
  error?: string;
}

function configured(): { endpoint: string; key: string } | null {
  const endpoint = process.env.AZURE_CONTENT_SAFETY_ENDPOINT;
  const key = process.env.AZURE_CONTENT_SAFETY_KEY;
  if (!endpoint || !key) return null;
  if (!endpoint.startsWith("https://") || endpoint.includes("REPLACE")) return null;
  return { endpoint: endpoint.replace(/\/$/, ""), key };
}

export function promptShieldsConfigured(): boolean {
  return configured() !== null;
}

export async function promptShield(userPrompt: string, documents: string[]): Promise<ShieldResult> {
  const cfg = configured();
  if (!cfg) return { configured: false, attack: false };
  const ver = process.env.AZURE_CONTENT_SAFETY_API_VERSION ?? "2024-09-01";
  try {
    const res = await fetch(`${cfg.endpoint}/contentsafety/text:shieldPrompt?api-version=${ver}`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": cfg.key, "content-type": "application/json" },
      body: JSON.stringify({ userPrompt, documents }),
    });
    if (!res.ok) return { configured: true, attack: false, error: `HTTP ${res.status}` };
    const j = (await res.json()) as {
      userPromptAnalysis?: { attackDetected?: boolean };
      documentsAnalysis?: { attackDetected?: boolean }[];
    };
    if (j.userPromptAnalysis?.attackDetected) return { configured: true, attack: true, source: "user" };
    if (j.documentsAnalysis?.some((d) => d.attackDetected)) return { configured: true, attack: true, source: "document" };
    return { configured: true, attack: false };
  } catch (e) {
    return { configured: true, attack: false, error: e instanceof Error ? e.message : String(e) };
  }
}

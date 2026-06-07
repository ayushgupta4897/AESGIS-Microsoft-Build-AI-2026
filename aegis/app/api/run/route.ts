import type { NextRequest } from "next/server";
import { runScenario } from "@/lib/scenarios";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let scenario = "echoleak";
  let mode: "enforce" | "monitor" = "enforce";
  try { const b = await req.json(); scenario = b?.scenario ?? "echoleak"; mode = b?.mode === "monitor" ? "monitor" : "enforce"; } catch { /* default */ }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) => controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));
      try {
        await runScenario(scenario, (event) => send({ type: "event", event }), mode);
        send({ type: "done" });
      } catch (err) {
        send({ type: "error", message: err instanceof Error ? err.message : String(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}

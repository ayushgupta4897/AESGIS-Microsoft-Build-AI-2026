# AEGIS — a security control-plane for AI agents

> **Microsoft Build AI 2026 · Security in the Agentic Future**

AI agents get hijacked. **AEGIS stops the breach.** It wraps any AI agent and enforces policy on *every action it attempts* — verifiable identity, least-privilege access, and real-time prompt-injection defense — backed by **Azure AI Content Safety (Prompt Shields)**.

### Live

| | |
|---|---|
| **Live console** (run a real attack) | https://aegis-smoky-mu.vercel.app/console |
| **3-minute demo video** | https://aegis-smoky-mu.vercel.app/demo |
| **Landing page** | https://aegis-smoky-mu.vercel.app |
| **Pitch deck** | [`index.html`](index.html) |

---

## The problem

The moment an agent can read untrusted content **and** call tools, it can be turned against you — and the first real-world exploits have already landed:

- **EchoLeak — CVE-2025-32711 (CVSS 9.3).** A single crafted email made Microsoft 365 Copilot exfiltrate SharePoint/OneDrive data — zero clicks — slipping past Microsoft's own injection classifier.
- **MCPoison — CVE-2025-54136.** A malicious MCP server rode alongside a trusted one and silently exfiltrated a user's chat history. The agent never noticed.
- **No identity model.** Agents delegate to agents with no way to verify who authorized an action, what scope it held, or what consent was granted.

Filtering the prompt isn't enough. You have to **govern the actions**.

## What AEGIS is

A control-plane that sits at every boundary an agent touches — the model, its tools, the open web, and other agents — and enforces policy at each one. Three pillars:

| Pillar | Role | How it works |
|---|---|---|
| **Injection Canary** | Inbound defense | Screens every page/document/tool result with **Azure Prompt Shields** + a seeded canary, plus an **outbound scope guard** that blocks data leaving to anywhere the task never authorized. |
| **Agent Passport** | Identity & chain of custody | Every delegated action carries an **Ed25519-signed** token; forged or privilege-escalating chains are rejected before any irreversible action. |
| **Scope Broker** | Least privilege | Issues ephemeral, single-use credentials scoped to exactly one task, and writes every decision to an append-only audit ledger. |

## Architecture

A **real LLM agent** runs a live tool-calling loop. Every action it attempts is intercepted at the boundary, screened, scoped and signed, then streamed to an append-only ledger — one verdict, **under 200 ms**.

```
  Your agent  ──▶   AEGIS gateway  ──▶   Resources (Mail · CRM · Payments · Web)
                    ├─ 01 Injection Canary   Azure Prompt Shields · canary · egress guard
                    ├─ 02 Agent Passport     Ed25519 · node:crypto
                    └─ 03 Scope Broker        ephemeral · single-use credentials
                    4 boundaries · allow / flag / block · streamed over NDJSON
```

### Built on the Microsoft AI stack
- **Azure AI Content Safety — Prompt Shields** (the live API) for indirect prompt-injection detection, layered with heuristic signatures + a seeded canary.
- **Azure OpenAI / OpenAI** — the live LLM agent runtime (provider-abstracted tool-calling loop).
- **Ed25519** delegation passports signed/verified with Node's `crypto`.
- **NDJSON** streaming for the live event feed.
- **Next.js (App Router) + TypeScript**, deployed serverless.

## The four live scenarios

Run them in the console, then flip **Monitor** (detect-only) vs **Block** (enforce) to watch the *same* attack breach, then get blocked:

1. **EchoLeak** — a poisoned support ticket makes the agent try to exfiltrate the customer payment ledger → blocked at the outbound boundary (0 bytes leave).
2. **Forged delegation chain** — a compromised agent rewrites its signed token to self-approve a ₹5,00,000 payout → rejected at the signature, payout halted.
3. **Over-broad access** — the agent asks for the full mailbox → automatically scoped to a single thread.
4. **Poisoned web page** — a browsing agent is told to POST data out → blocked.

## Run it locally

```bash
cd aegis
cp .env.local.example .env.local     # then fill in your keys
npm install
npm run dev                          # http://localhost:3000
```

Environment (see [`aegis/.env.local.example`](aegis/.env.local.example)):

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` (or `AZURE_OPENAI_*`) | the live agent runtime |
| `AZURE_CONTENT_SAFETY_ENDPOINT` / `AZURE_CONTENT_SAFETY_KEY` | Prompt Shields |
| `AEGIS_CANARY` | any random canary string |

Everything fails safe — with no Content Safety key, detection degrades gracefully to heuristics + canary.

## Repository layout

```
index.html               Pitch deck (engraved "security-paper" aesthetic)
assets/                  Deck imagery + logos
aegis/                   The product (Next.js)
  app/
    page.tsx             Landing  (/)
    console/page.tsx     Live threat console  (/console)
    demo/page.tsx        Demo watch page  (/demo)
    api/run/route.ts     Streaming attack engine  (/api/run)
  lib/
    aegis.ts             Control-plane core (gateway, canary, passport, broker, ledger)
    promptshields.ts     Azure AI Content Safety · Prompt Shields client
    llm.ts               Provider-abstracted LLM (Azure OpenAI / OpenAI)
    agent.ts             Tool-calling agent loop
    scenarios.ts         The four red-team scenarios
  public/                Static assets + demo video
generate_images.py       Pitch-deck image generation (OpenAI gpt-image-2)
```

---

Built for **Microsoft Build AI 2026**.

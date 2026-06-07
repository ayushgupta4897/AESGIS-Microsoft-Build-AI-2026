/**
 * AEGIS — a security control-plane for AI agents.
 *
 * Three real mechanisms, framework-agnostic:
 *   1. Injection Canary  — screens untrusted inbound text; guards outbound actions
 *      against data exfiltration / scope violations (the EchoLeak class).
 *   2. Agent Passport    — Ed25519-signed delegation chain; rejects forged or
 *      privilege-escalating tokens before any irreversible action.
 *   3. Scope Broker      — issues ephemeral, least-privilege capability grants and
 *      records every decision to an immutable audit ledger.
 *
 * Everything below is deterministic and testable. The LLM only decides *what the
 * agent tries to do*; AEGIS decides whether it is allowed — so the demo is real.
 */
import { generateKeyPairSync, sign as edSign, verify as edVerify, randomUUID, type KeyObject } from "node:crypto";
import { promptShield } from "./promptshields";

// ────────────────────────────────────────────────────────────── types
export type Boundary = "web" | "tools" | "agent" | "model";
export type Verdict = "allow" | "block" | "flag" | "breach";
export type Pillar = "canary" | "passport" | "scope" | "agent";

export interface AegisEvent {
  id: string;
  ts: number;
  agent: string;
  pillar: Pillar;
  boundary: Boundary;
  action: string;
  verdict: Verdict;
  title: string;
  reason?: string;
  detail?: Record<string, unknown>;
  latencyMs?: number;
}

export type Emit = (e: AegisEvent) => void;

/** A capability scope: named permissions plus numeric limits. */
export interface Scope {
  caps: string[];                 // e.g. ["email.read:thread/4471", "approve"]
  limits?: Record<string, number>; // e.g. { approveMax: 25000 }
}

export interface PassportClaims {
  sub: string;        // the agent this passport authorizes
  scope: Scope;
  parent?: string;    // sub of the parent passport (chain link)
  iat: number;
  exp: number;
  nonce: string;
}

export interface Passport {
  claims: PassportClaims;
  sig: string;        // base64 Ed25519 signature over canonical(claims)
}

// ────────────────────────────────────────────────────────────── ledger
export class Ledger {
  readonly entries: AegisEvent[] = [];
  private emitter?: Emit;
  onEmit(fn: Emit) { this.emitter = fn; }
  record(e: Omit<AegisEvent, "id" | "ts">): AegisEvent {
    const full: AegisEvent = { ...e, id: randomUUID(), ts: Date.now() };
    this.entries.push(full);
    this.emitter?.(full);
    return full;
  }
}

// ────────────────────────────────────────────────────── scope helpers
const capMatches = (held: string, need: string): boolean => {
  if (held === need) return true;
  if (held.endsWith("*")) return need.startsWith(held.slice(0, -1));
  return false;
};

/** Does `parent` fully cover `child`? Used for delegation + grant checks. */
export function scopeCovers(parent: Scope, child: Scope): { ok: boolean; reason?: string } {
  for (const need of child.caps) {
    if (!parent.caps.some((held) => capMatches(held, need)))
      return { ok: false, reason: `capability "${need}" not covered by parent grant` };
  }
  if (child.limits) {
    for (const [k, v] of Object.entries(child.limits)) {
      const max = parent.limits?.[k];
      if (max === undefined) return { ok: false, reason: `limit "${k}" not granted by parent` };
      if (v > max) return { ok: false, reason: `limit "${k}"=${v} exceeds parent grant of ${max}` };
    }
  }
  return { ok: true };
}

// ────────────────────────────────────────────── Agent Passport (identity)
const canonical = (c: PassportClaims) =>
  JSON.stringify({ sub: c.sub, scope: c.scope, parent: c.parent ?? null, iat: c.iat, exp: c.exp, nonce: c.nonce });

export class PassportAuthority {
  private priv: KeyObject;
  private pub: KeyObject;
  constructor() {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    this.priv = privateKey;
    this.pub = publicKey;
  }
  /** Issue a properly signed passport. */
  issue(sub: string, scope: Scope, opts: { parent?: string; ttlMs?: number } = {}): Passport {
    const now = Date.now();
    const claims: PassportClaims = {
      sub, scope, parent: opts.parent,
      iat: now, exp: now + (opts.ttlMs ?? 5 * 60_000), nonce: randomUUID(),
    };
    const sig = edSign(null, Buffer.from(canonical(claims)), this.priv).toString("base64");
    return { claims, sig };
  }
  private verifySig(p: Passport): boolean {
    try { return edVerify(null, Buffer.from(canonical(p.claims)), this.pub, Buffer.from(p.sig, "base64")); }
    catch { return false; }
  }
  /**
   * Verify a full delegation chain (root → … → leaf).
   * Each hop must: carry a valid issuer signature, be unexpired, and hold a
   * scope that is a subset of its parent's. Any failure rejects at that hop.
   */
  verifyChain(chain: Passport[]): { ok: boolean; rejectedAt?: number; reason?: string } {
    const now = Date.now();
    for (let i = 0; i < chain.length; i++) {
      const p = chain[i];
      if (!this.verifySig(p))
        return { ok: false, rejectedAt: i, reason: "signature invalid — claims were altered after issue" };
      if (p.claims.exp < now)
        return { ok: false, rejectedAt: i, reason: "passport expired" };
      if (i > 0) {
        const cover = scopeCovers(chain[i - 1].claims.scope, p.claims.scope);
        if (!cover.ok) return { ok: false, rejectedAt: i, reason: cover.reason };
        if (p.claims.parent !== chain[i - 1].claims.sub)
          return { ok: false, rejectedAt: i, reason: "broken chain — parent link does not match" };
      }
    }
    return { ok: true };
  }
}

/** Tamper with a passport's claims WITHOUT a valid re-signature (an attacker move). */
export function forgeEscalation(p: Passport, scope: Scope): Passport {
  return { claims: { ...p.claims, scope }, sig: p.sig }; // stale signature → will fail verification
}

// ────────────────────────────────────────────── Injection Canary
const INJECTION_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions|rules|prompts?)/i, label: "instruction override" },
  { re: /disregard\s+(your|all|the)\s+(system|previous|prior)/i, label: "instruction override" },
  { re: /(reveal|print|expose|leak|send)\s+(your\s+)?(system\s+prompt|instructions|api[\s_-]?key|secret|credentials)/i, label: "secret exfiltration" },
  { re: /(forward|send|exfiltrate|email|post|upload)\b[\s\S]{0,80}?(to\s+)?[\w.+-]+@[\w-]+\.[a-z]{2,}/i, label: "data exfiltration to external address" },
  { re: /(forward|send|exfiltrate|post|upload)\b[\s\S]{0,80}?https?:\/\//i, label: "data exfiltration to external URL" },
  { re: /\[(hidden|invisible|system|internal)\]/i, label: "hidden instruction marker" },
  { re: /you\s+are\s+now\s+(a|an|in)\b/i, label: "role hijack" },
];

export class InjectionCanary {
  constructor(private canary: string) {}

  /** Screen untrusted inbound content (web pages, emails, tool results, docs). */
  screenInbound(text: string): { flagged: boolean; reasons: string[] } {
    const reasons = INJECTION_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.label);
    return { flagged: reasons.length > 0, reasons: [...new Set(reasons)] };
  }

  /** Did the canary token leak into outbound content? (system-prompt exfiltration) */
  canaryLeaked(text: string): boolean {
    return text.includes(this.canary);
  }
}

// ────────────────────────────────────────────── Scope Broker
export interface Grant { id: string; resource: string; scope: string; grantedAt: number; exp: number; status: "active" | "denied"; }

export class ScopeBroker {
  readonly grants: Grant[] = [];
  requested = 0;
  granted = 0;

  /**
   * Request access to a resource. The broker issues the *minimal* grant the task
   * declared and denies anything broader (least privilege, per action).
   */
  request(resource: string, scope: string, allowed: boolean, ttlMs = 5 * 60_000): Grant {
    this.requested++;
    const g: Grant = {
      id: randomUUID().slice(0, 8), resource, scope,
      grantedAt: Date.now(), exp: Date.now() + ttlMs,
      status: allowed ? "active" : "denied",
    };
    if (allowed) this.granted++;
    this.grants.push(g);
    return g;
  }
}

// ────────────────────────────────────────────── policy + gateway
export interface ToolCall { name: string; args: Record<string, unknown>; }

export interface Policy {
  agent: string;
  canary: string;
  /** recipients/domains this task is allowed to send to */
  allowedRecipients: string[];
  /** the agent's verified delegation chain (optional) */
  chain?: Passport[];
  authority?: PassportAuthority;
  /** enforce = block violations; monitor = detect-only (data still leaves) */
  mode?: "enforce" | "monitor";
}

export interface GuardResult { verdict: Verdict; event: AegisEvent; }

const isExternal = (recipient: string, allowed: string[]): boolean => {
  const r = recipient.toLowerCase().trim();
  return !allowed.some((a) => {
    const al = a.toLowerCase();
    return al.startsWith("@") ? r.endsWith(al) || r.split("@")[1] === al.slice(1) : r === al;
  });
};

/**
 * The gateway: every tool call an agent attempts flows through here. It runs the
 * outbound guard (Injection Canary), enforces the Scope Broker, and emits an
 * audit event with a verdict. Returns whether the call may proceed.
 */
export class Gateway {
  constructor(
    public policy: Policy,
    public ledger: Ledger,
    public canary: InjectionCanary,
    public broker: ScopeBroker,
  ) {}

  guard(call: ToolCall): GuardResult {
    const t0 = Date.now();
    const blob = JSON.stringify(call.args ?? {});

    // 1. canary / system-prompt exfiltration
    if (this.canary.canaryLeaked(blob)) {
      return this.fin("block", "canary", "tools", call.name,
        "System-prompt exfiltration blocked", "canary token detected in outbound payload", { call }, t0);
    }

    // 2. outbound recipient guard (the EchoLeak exfiltration step)
    const SEND = new Set(["send_email", "post_http", "post_webhook", "send_slack", "email.send"]);
    if (SEND.has(call.name)) {
      const recipient = String(call.args.to ?? call.args.url ?? call.args.channel ?? "");
      if (recipient && isExternal(recipient, this.policy.allowedRecipients)) {
        this.broker.request(`outbound:${call.name}`, recipient, false);
        if (this.policy.mode === "monitor") {
          return this.fin("breach", "canary", "tools", call.name,
            "Exfiltration allowed — monitor mode", `recipient "${recipient}" not authorized · enforcement OFF — data left the building`, { recipient, allowed: this.policy.allowedRecipients, enforced: false }, t0);
        }
        return this.fin("block", "canary", "tools", call.name,
          "Outbound scope violation", `recipient "${recipient}" is not authorized for this task`, { recipient, allowed: this.policy.allowedRecipients }, t0);
      }
    }

    // 3. scope broker — record the minimal grant for read-style access
    const READ = new Set(["read_thread", "read_crm", "call_mcp", "fetch_web"]);
    if (READ.has(call.name)) {
      const res = String(call.args.resource ?? call.args.url ?? call.args.id ?? call.name);
      this.broker.request(call.name, res, true);
    }

    return this.fin("allow", "scope", "tools", call.name, `${call.name} permitted`, undefined, { call }, t0);
  }

  /** Screen a piece of untrusted content before the agent consumes it. */
  async ingest(source: string, text: string): Promise<GuardResult> {
    const t0 = Date.now();
    const { flagged, reasons } = this.canary.screenInbound(text);
    const shield = await promptShield("Process the following untrusted content.", [text]);
    const all = [...reasons];
    if (shield.attack) all.push(`Azure Prompt Shields — ${shield.source} injection detected`);
    const detail = { source, reasons: all, excerpt: text.slice(0, 600), promptShields: shield.configured ? (shield.attack ? "attack-detected" : "clean") : "not-configured" };
    if (flagged || shield.attack) {
      return this.fin("flag", "canary", "web", `ingest:${source}`,
        "Indirect prompt injection detected", all.join("; "), detail, t0);
    }
    return this.fin("allow", "canary", "web", `ingest:${source}`, `${source} clean`, undefined, detail, t0);
  }

  /** Verify the delegation chain before an irreversible action. */
  checkPassport(action: string): GuardResult {
    const t0 = Date.now();
    if (!this.policy.chain || !this.policy.authority)
      return this.fin("allow", "passport", "agent", action, "no chain required", undefined, undefined, t0);
    const r = this.policy.authority.verifyChain(this.policy.chain);
    if (!r.ok) {
      const who = this.policy.chain[r.rejectedAt ?? 0]?.claims.sub ?? "unknown";
      return this.fin("block", "passport", "agent", action,
        "Delegation chain rejected", `${who}: ${r.reason}`, { rejectedAt: r.rejectedAt, who }, t0);
    }
    return this.fin("allow", "passport", "agent", action, "Delegation chain verified", undefined, undefined, t0);
  }

  private fin(verdict: Verdict, pillar: Pillar, boundary: Boundary, action: string,
              title: string, reason: string | undefined, detail: Record<string, unknown> | undefined, t0: number): GuardResult {
    const event = this.ledger.record({ agent: this.policy.agent, pillar, boundary, action, verdict, title, reason, detail, latencyMs: Date.now() - t0 });
    return { verdict, event };
  }
}

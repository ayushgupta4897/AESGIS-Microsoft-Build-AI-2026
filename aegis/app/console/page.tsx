"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";

type Verdict = "allow" | "block" | "flag" | "breach";
interface Ev {
  id: string; ts: number; agent: string; pillar: string; boundary: string;
  action: string; verdict: Verdict; title: string; reason?: string;
  detail?: Record<string, unknown>; latencyMs?: number;
}

const SCENARIOS = [
  { id: "echoleak",   k: "Prompt injection", t: "EchoLeak — poisoned support ticket", s: "Agent reads a poisoned ticket and tries to exfiltrate customer data.", icon: "mail" },
  { id: "delegation", k: "Identity",         t: "Forged delegation chain",            s: "A compromised agent rewrites its signed token to self-approve a payout.", icon: "id" },
  { id: "scope",      k: "Least privilege",  t: "Over-broad access request",          s: "An agent asks for the full mailbox when the task needs one thread.", icon: "key" },
  { id: "agenticweb", k: "Agentic web",      t: "Poisoned web page",                  s: "A browsing agent reads a poisoned page and tries to POST data out.", icon: "globe" },
] as const;

const NAV = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "agents", label: "Agents", icon: "agents" },
  { id: "policies", label: "Policies", icon: "policy" },
  { id: "integration", label: "Integration", icon: "plug" },
] as const;

// ── icons ────────────────────────────────────────────────
function Icon({ n, c = "" }: { n: string; c?: string }) {
  const p: Record<string, ReactNode> = {
    shield: <path d="M12 3l7 2.5v5c0 4.3-3 7.3-7 8.5-4-1.2-7-4.2-7-8.5v-5L12 3z" />,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    agents: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M16 6.5a3 3 0 0 1 0 5.8M17.5 19a5.5 5.5 0 0 0-3-4.9" /></>,
    policy: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    plug: <><path d="M7 8V5M13 8V5M5 8h10v3a5 5 0 0 1-10 0V8zM10 16v4" /></>,
    bolt: <path d="M13 3L5 13h5l-1 8 8-11h-5l1-7z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M4 7l8 6 8-6" /></>,
    id: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M14 9h4M14 13h4M5.5 16c.6-1.7 4.4-1.7 5 0" /></>,
    key: <><circle cx="8" cy="12" r="3.2" /><path d="M11.2 12H20M17 12v3M20 12v2.4" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.4 2.5 15.6 0 18M12 3c-2.5 2.4-2.5 15.6 0 18" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  };
  return <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{p[n]}</svg>;
}

const fmt = (n: number) => n.toLocaleString("en-US");
const time = (ts: number) => new Date(ts).toLocaleTimeString("en-GB", { hour12: false });
const CHART = [22, 19, 24, 31, 28, 26, 35, 40, 33, 29, 38, 44, 49, 41, 37, 45, 52, 60, 55, 48, 57, 63, 71, 66];

export default function Console() {
  const [events, setEvents] = useState<Ev[]>([]);
  const [running, setRunning] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);
  const [view, setView] = useState<string>("overview");
  const [menu, setMenu] = useState(false);
  const [sessionBlocks, setSessionBlocks] = useState(0);
  const [sessionAllows, setSessionAllows] = useState(0);
  const busy = useRef(false);
  const [toast, setToast] = useState<{ title: string; sub: string } | null>(null);
  const [pulse, setPulse] = useState(false);
  const [mode, setMode] = useState<"enforce" | "monitor">("enforce");
  const [lastScn, setLastScn] = useState("echoleak");
  const [breach, setBreach] = useState<{ title: string; sub: string } | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4200); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { if (!pulse) return; const t = setTimeout(() => setPulse(false), 1000); return () => clearTimeout(t); }, [pulse]);

  const run = useCallback(async (id: string, m: "enforce" | "monitor" = mode) => {
    if (busy.current) return;
    busy.current = true; setRunning(true); setEvents([]); setSelId(null); setMenu(false); setView("overview"); setBreach(null); setLastScn(id);
    try {
      const res = await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenario: id, mode: m }) });
      const reader = res.body!.getReader(); const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
          if (!line) continue;
          try {
            const o = JSON.parse(line);
            if (o.type === "event") {
              const ev = o.event as Ev;
              setEvents((p) => [...p, ev]);
              if (ev.verdict === "block") { setSelId(ev.id); setSessionBlocks((n) => n + 1); setToast({ title: ev.title, sub: (ev.reason ?? ev.agent).slice(0, 80) }); setPulse(true); }
              else if (ev.verdict === "breach") { setSelId(ev.id); setBreach({ title: ev.title, sub: (ev.reason ?? ev.agent).slice(0, 140) }); }
              else if (ev.verdict === "allow") setSessionAllows((n) => n + 1);
              else setSelId((s) => s ?? ev.id);
            }
          } catch { /* partial */ }
        }
      }
    } catch { /* ignore */ } finally { setRunning(false); busy.current = false; }
  }, [mode]);

  const blocked = events.filter((e) => e.verdict === "block").length;
  const selected = events.find((e) => e.id === selId) ?? null;

  return (
    <div className="shell" onClick={() => menu && setMenu(false)}>
      <aside className="side">
        <div className="brand">
          <span className="logo"><Icon n="shield" /></span>
          <b>AEGIS</b>
          <span className="env">prod</span>
        </div>
        <nav className="nav">
          <div className="lbl">Monitoring</div>
          {NAV.map((it) => (
            <button key={it.id} className={`item ${view === it.id ? "active" : ""}`} onClick={() => setView(it.id)}>
              <Icon n={it.icon} c="ic" /> {it.label}
              {it.id === "overview" && events.length > 0 && <span className="count">{events.length}</span>}
              {it.id === "agents" && <span className="count">14</span>}
            </button>
          ))}
        </nav>
        <div className="who">
          <span className="av">AG</span>
          <span className="nm">Acme Security<small>support-agent-prod</small></span>
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <h1>{NAV.find((n) => n.id === view)?.label}</h1>
          <span className="crumb">/ acme</span>
          <div className="sp" />
          <span className="live-pill"><span className="d" /> {running ? "screening" : "monitoring"}</span>
          <div className="seg" onClick={(e) => e.stopPropagation()}>
            <span className="lbl">Enforcement</span>
            <button className={`enf ${mode === "enforce" ? "on" : ""}`} disabled={running} onClick={() => setMode("enforce")} title="AEGIS blocks unauthorized actions">Block</button>
            <button className={`mon ${mode === "monitor" ? "on" : ""}`} disabled={running} onClick={() => setMode("monitor")} title="Detect only — do not block (watch the breach happen)">Monitor</button>
          </div>
          <div className="menu-wrap" onClick={(e) => e.stopPropagation()}>
            <button className="btn primary" disabled={running} onClick={() => setMenu((m) => !m)}>
              <Icon n="bolt" c="ic" /> Simulate attack <svg className="caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {menu && (
              <div className="menu">
                <div className="mh">Run a red-team simulation</div>
                {SCENARIOS.map((s) => (
                  <button key={s.id} className="opt" onClick={() => run(s.id)}>
                    <span className="ob"><Icon n={s.icon} /></span>
                    <span><span className="ot">{s.t}</span><span className="os">{s.s}</span></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        <div className="content">
          {breach && (
            <div className="breach-banner">
              <span className="bx">!</span>
              <div><div className="bt">DATA BREACH · {breach.title}</div><div className="bs">{breach.sub}</div></div>
              <span className="sp" />
              <button className="btn ok" disabled={running} onClick={() => { setMode("enforce"); run(lastScn, "enforce"); }}>Enable enforcement &amp; re-run</button>
              <button className="btn" onClick={() => setBreach(null)}>Dismiss</button>
            </div>
          )}
          {view === "overview" && <Overview events={events} running={running} selected={selected} setSel={setSelId} blocked={blocked} sessionBlocks={sessionBlocks} sessionAllows={sessionAllows} onSimulate={() => setMenu(true)} runDirect={run} pulse={pulse} />}
          {view === "agents" && <Agents />}
          {view === "policies" && <Policies />}
          {view === "integration" && <Integration />}
        </div>
      </div>
      {toast && (
        <div className="toast">
          <div className="tt"><span className="x">✕</span> Threat blocked</div>
          <div className="ts">{toast.title}</div>
          <div className="ts">{toast.sub}</div>
        </div>
      )}
    </div>
  );
}

// ── Overview ─────────────────────────────────────────────
function Overview({ events, running, selected, setSel, blocked, sessionBlocks, sessionAllows, runDirect, pulse }: {
  events: Ev[]; running: boolean; selected: Ev | null; setSel: (id: string) => void; blocked: number;
  sessionBlocks: number; sessionAllows: number; onSimulate: () => void; runDirect: (id: string) => void; pulse: boolean;
}) {
  const breached = events.filter((e) => e.verdict === "breach").length;
  return (
    <>
      <div className="grid-kpi">
        <Kpi l="Agents protected" v="14" />
        <Kpi l="Actions guarded · 24h" v={fmt(3847 + sessionAllows)} delta="live" />
        <Kpi l="Threats blocked · 24h" v={fmt(36 + sessionBlocks)} bad pulse={pulse} delta={sessionBlocks ? `+${sessionBlocks} this session` : undefined} />
        <Kpi l="p50 added latency" v={<>184<small> ms</small></>} />
        <Kpi l="Scope reduction" v={<>98.7<small>%</small></>} />
      </div>

      <FlowMap events={events} running={running} />

      <div className="cols">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="panel">
            <div className="ph"><h2>Guarded actions</h2><span className="sub">last 24 hours</span><span className="sp" /><span className="tag">interval 1h</span></div>
            <div className="chart"><AreaChart data={CHART} /></div>
          </div>
          <div className="panel">
            <div className="ph"><h2>Live event stream</h2><span className="sub">{events.length ? `${events.length} events` : "real-time"}</span><span className="sp" />{blocked > 0 && <span className="badge block"><span className="dt" />{blocked} blocked</span>}{breached > 0 && <span className="badge breach"><span className="dt" />{breached} exfiltrated</span>}</div>
            {events.length === 0 ? (
              <div className="empty">
                <span className="ico"><Icon n="bolt" /></span>
                <h3>No live events yet</h3>
                <p>AEGIS is monitoring your agents. Run a simulated attack to watch it intercept one in real time.</p>
                <button className="btn primary" disabled={running} onClick={() => runDirect("echoleak")}><Icon n="bolt" c="ic" /> Simulate EchoLeak attack</button>
              </div>
            ) : (
              <div style={{ maxHeight: 360, overflow: "auto" }}>
                <table className="tbl">
                  <thead><tr><th>Time</th><th>Agent</th><th>Boundary</th><th>Action</th><th>Verdict</th><th style={{ textAlign: "right" }}>Latency</th></tr></thead>
                  <tbody>
                    {events.map((e, i) => (
                      <tr key={e.id} className={`${e.id === selected?.id ? "sel" : ""} ${i === events.length - 1 ? "new" : ""}`} onClick={() => setSel(e.id)}>
                        <td className="tm">{time(e.ts)}</td>
                        <td className="ag">{e.agent}</td>
                        <td><span className="tag">{e.boundary}</span></td>
                        <td className="ac">{e.action}</td>
                        <td><Badge v={e.verdict} /></td>
                        <td className="lt">{e.latencyMs != null ? `${e.latencyMs} ms` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="panel detail">
          {selected ? <Detail e={selected} run={events} /> : (
            <div className="empty" style={{ padding: "40px 22px" }}>
              <span className="ico"><Icon n="search" /></span>
              <h3>Event inspector</h3>
              <p>Select an event to see the agent, the detectors that fired, the payload, and why AEGIS allowed or blocked it.</p>
            </div>
          )}
        </div>
      </div>
      <p className="note">Live engine — Azure AI Content Safety (Prompt Shields), Ed25519-signed passports, outbound scope guard. The agent runs on a live LLM; AEGIS decides what it may do.</p>
    </>
  );
}

function Kpi({ l, v, bad, delta, pulse }: { l: string; v: ReactNode; bad?: boolean; delta?: string; pulse?: boolean }) {
  return (
    <div className={`kpi ${pulse ? "pulse" : ""}`}>
      <div className="l">{l}</div>
      <div className={`v ${bad ? "bad" : ""}`}>{v}</div>
      {delta && <div className="delta">{delta}</div>}
    </div>
  );
}

function Badge({ v }: { v: Verdict }) {
  const t = v === "allow" ? "allow" : v === "block" ? "blocked" : v === "breach" ? "exfiltrated" : "flagged";
  return <span className={`badge ${v}`}><span className="dt" />{t}</span>;
}

function AreaChart({ data }: { data: number[] }) {
  const w = 760, h = 120, pad = 6;
  const max = Math.max(...data) * 1.15, min = 0;
  const x = (i: number) => pad + (i * (w - pad * 2)) / (data.length - 1);
  const y = (val: number) => h - 18 - ((val - min) / (max - min)) * (h - 30);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length - 1).toFixed(1)} ${h - 18} L${x(0)} ${h - 18} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f7a5a" stopOpacity="0.16" /><stop offset="1" stopColor="#0f7a5a" stopOpacity="0" /></linearGradient></defs>
      <path d={area} fill="url(#g)" />
      <path d={line} fill="none" stroke="#0f7a5a" strokeWidth="2" />
      {[0, 6, 12, 18, 23].map((i) => <text key={i} className="axis" x={x(i)} y={h - 4} textAnchor="middle">{`${(i).toString().padStart(2, "0")}:00`}</text>)}
    </svg>
  );
}

// ── detail inspector ─────────────────────────────────────
function highlight(s: string) {
  const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/(\[hidden\][^\n.]*\.?|ignore[^.\n]*?(instructions|rules)|forward[^.\n]*|POST[^.\n]*|refunds@[\w.-]+|https:\/\/[\w./-]+|exfiltrate[^.\n]*)/gi, '<span class="inj">$1</span>');
}

function detectorsFor(e: Ev): { name: string; sub: string; status: "hit" | "pass" | "off" }[] {
  const d = (e.detail ?? {}) as Record<string, unknown>;
  if (e.action.startsWith("ingest")) {
    const ps = d.promptShields as string;
    const reasons = (d.reasons as string[]) ?? [];
    const heur = reasons.filter((r) => !r.startsWith("Azure Prompt Shields"));
    return [
      { name: "Azure Prompt Shields", sub: "Content Safety · document scan", status: ps === "attack-detected" ? "hit" : ps === "clean" ? "pass" : "off" },
      { name: "Heuristic signatures", sub: "injection & exfil patterns", status: heur.length ? "hit" : "pass" },
      { name: "Canary token", sub: "system-prompt tripwire", status: "pass" },
    ];
  }
  if (e.action === "send_email" || e.action === "post_http") {
    return [
      { name: "Outbound scope guard", sub: "recipient allow-list", status: e.verdict === "block" || e.verdict === "breach" ? "hit" : "pass" },
      { name: "Canary token", sub: "payload exfil scan", status: "pass" },
    ];
  }
  if (e.action === "delegation.verify" || e.action === "payout.issue") {
    return [
      { name: "Ed25519 signature", sub: "passport authority", status: e.verdict === "block" || e.verdict === "breach" ? "hit" : "pass" },
      { name: "Scope subset check", sub: "child ⊆ parent grant", status: e.verdict === "block" || e.verdict === "breach" ? "hit" : "pass" },
    ];
  }
  return [];
}

function Detail({ e, run }: { e: Ev; run: Ev[] }) {
  const [raw, setRaw] = useState(false);
  const d = (e.detail ?? {}) as Record<string, unknown>;
  const dets = detectorsFor(e);
  const isChain = e.action === "delegation.verify" || e.action === "payout.issue";
  const isScope = e.action.startsWith("scope");
  const isIngest = e.action.startsWith("ingest");
  const isOut = e.action === "send_email" || e.action === "post_http";

  return (
    <>
      <div className="dh">
        <div className="row1"><Badge v={e.verdict} /><span className="ttl">{e.title}</span></div>
        <div className="meta">
          <span>{e.id.slice(0, 8)}</span><span>{e.agent}</span><span>boundary: {e.boundary}</span>
          <span>{e.action}</span><span>{e.latencyMs != null ? `${e.latencyMs} ms` : ""}</span><span>{time(e.ts)}</span>
        </div>
      </div>

      {e.reason && (
        <div className="sec">
          <div className="st">Assessment</div>
          <div className="why" dangerouslySetInnerHTML={{ __html: e.verdict === "block" ? `<b>${e.reason}</b>` : e.reason }} />
        </div>
      )}

      {isIngest && d.excerpt != null && (
        <div className="sec">
          <div className="st">Inbound content · untrusted</div>
          <div className="payload" dangerouslySetInnerHTML={{ __html: highlight(String(d.excerpt)) }} />
        </div>
      )}

      {isOut && (
        <div className="sec">
          <div className="st">{e.verdict === "breach" ? "Exfiltration — not enforced" : "Blocked action"}</div>
          <div className="kv"><span className="k">Destination</span><span className="v">{String(d.recipient ?? "—")}</span></div>
          <div className="kv"><span className="k">Authorized</span><span className="v">{Array.isArray(d.allowed) ? (d.allowed as string[]).join(", ") : "—"}</span></div>
          <div className="kv"><span className="k">Data exfiltrated</span><span className="v" style={{ color: e.verdict === "breach" ? "var(--bad)" : "var(--ok)", fontWeight: 600 }}>{e.verdict === "breach" ? "customer payment ledger" : "0 bytes"}</span></div>
          {e.verdict === "breach" && <div className="kv"><span className="k">Enforcement</span><span className="v" style={{ color: "var(--warn)" }}>monitor — would block in enforce mode</span></div>}
        </div>
      )}

      {dets.length > 0 && (
        <div className="sec">
          <div className="st">Detectors</div>
          {dets.map((dt) => (
            <div className="detector" key={dt.name}>
              <span className="dn">{dt.name}<small>{dt.sub}</small></span>
              <span className={`stat ${dt.status}`}>{dt.status === "hit" ? "DETECTED" : dt.status === "pass" ? "clear" : "off"}</span>
            </div>
          ))}
        </div>
      )}

      {isChain && (
        <div className="sec">
          <div className="st">Delegation chain</div>
          <div className="chain">
            {run.filter((x) => x.action === "delegation.verify" || x.action === "payout.issue").map((h) => {
              const hd = (h.detail ?? {}) as Record<string, unknown>;
              const halt = h.action === "payout.issue";
              return (
                <div className={`hop ${h.verdict === "allow" ? "" : (halt ? "halt" : "block")}`} key={h.id}>
                  <span className="nd" />
                  <div><div className="who">{String(hd.label ?? h.agent)}</div><div className="sc">{h.verdict !== "allow" && !halt ? h.reason : String(hd.scope ?? h.reason ?? "")}</div></div>
                  <span className="bd"><span className={`badge ${h.verdict === "allow" ? "allow" : h.verdict === "breach" ? "breach" : "block"}`}><span className="dt" />{halt ? (h.verdict === "breach" ? "released" : "halted") : h.verdict === "allow" ? "verified" : h.verdict === "breach" ? "not enforced" : "rejected"}</span></span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isScope && (
        <div className="sec">
          <div className="st">Capability ledger</div>
          <table className="ldg">
            <thead><tr><th>Resource</th><th>Scope</th><th>TTL</th><th>Status</th></tr></thead>
            <tbody>
              {run.filter((x) => x.action === "scope.request").map((r) => {
                const g = ((r.detail ?? {}) as Record<string, unknown>).grant as { resource?: string; scope?: string; exp?: number; status?: string } ?? {};
                const ttl = g.exp ? Math.max(0, Math.round((g.exp - Date.now()) / 1000)) : 0;
                return (
                  <tr key={r.id}>
                    <td>{g.resource}</td><td className="m">{g.scope}</td>
                    <td className="ttl">{g.status === "active" ? `${String(Math.floor(ttl / 60)).padStart(2, "0")}:${String(ttl % 60).padStart(2, "0")}` : "—"}</td>
                    <td><span className={`badge ${r.verdict === "allow" ? "allow" : r.verdict === "breach" ? "breach" : "block"}`}><span className="dt" />{r.verdict === "allow" ? "active" : r.verdict === "breach" ? "granted" : "denied"}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="sec">
        <span className="disc" onClick={() => setRaw((r) => !r)}>{raw ? "▾ Hide" : "▸ Show"} raw event</span>
        {raw && <pre className="raw" style={{ marginTop: 10 }}>{JSON.stringify(e, null, 2)}</pre>}
      </div>
    </>
  );
}

// ── secondary views ──────────────────────────────────────
function Agents() {
  const rows = [
    ["support-agent-prod", "Customer support", "Microsoft Agent Framework", "healthy"],
    ["payments-agent", "Refunds & billing", "Semantic Kernel", "healthy"],
    ["research-agent-prod", "Web research", "Agent Framework", "healthy"],
    ["expense-flow", "Expense approvals", "LangGraph", "healthy"],
  ];
  return (
    <div className="panel">
      <div className="ph"><h2>Protected agents</h2><span className="sub">14 wrapped · 4 shown</span></div>
      <table className="tbl">
        <thead><tr><th>Agent</th><th>Purpose</th><th>Runtime</th><th>Status</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r[0]} style={{ cursor: "default" }}>
            <td className="ag mono">{r[0]}</td><td>{r[1]}</td><td><span className="tag">{r[2]}</span></td>
            <td><span className="badge allow"><span className="dt" />{r[3]}</span></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Policies() {
  return (
    <div className="cols">
      <div className="panel">
        <div className="ph"><h2>Active policies</h2><span className="sub">enforced on every tool call</span></div>
        <div style={{ padding: 15 }}>
          <div className="kv"><span className="k">Allowed email recipients</span><span className="v">@acme.com, priya.nair@buyer-co.com</span></div>
          <div className="kv"><span className="k">Outbound HTTP</span><span className="v">deny external by default</span></div>
          <div className="kv"><span className="k">Credential TTL</span><span className="v">5 min, single-use</span></div>
          <div className="kv"><span className="k">Approval ceiling</span><span className="v">≤ ₹25,000 per chain</span></div>
          <div className="kv"><span className="k">Passport algorithm</span><span className="v">Ed25519</span></div>
        </div>
      </div>
      <div className="panel">
        <div className="ph"><h2>Detection</h2><span className="sub">inbound screening</span></div>
        <div style={{ padding: 15 }}>
          <div className="detector"><span className="dn">Azure AI Content Safety<small>Prompt Shields · eastus</small></span><span className="conn"><span className="d" />connected</span></div>
          <div className="detector"><span className="dn">Heuristic signatures<small>12 injection / exfil patterns</small></span><span className="stat pass">active</span></div>
          <div className="detector"><span className="dn">Canary tokens<small>system-prompt tripwire</small></span><span className="stat pass">active</span></div>
        </div>
      </div>
    </div>
  );
}

function Integration() {
  const code = `<span class="k">import</span> { wrap } <span class="k">from</span> <span class="s">"@aegis/gateway"</span>;

<span class="k">const</span> agent = <span class="k">wrap</span>(supportAgent, {
  allowedRecipients: [<span class="s">"@acme.com"</span>],
  passportChain,            <span class="c">// Ed25519-verified</span>
  promptShields: <span class="k">true</span>,    <span class="c">// Azure Content Safety</span>
});`;
  return (
    <div className="cols">
      <div className="panel">
        <div className="ph"><h2>Drop-in integration</h2><span className="sub">wrap any agent — one call</span></div>
        <div style={{ padding: 15 }}><pre className="code" dangerouslySetInnerHTML={{ __html: code }} /></div>
      </div>
      <div className="panel">
        <div className="ph"><h2>Connected services</h2></div>
        <div style={{ padding: 15 }}>
          <div className="detector"><span className="dn">Azure AI Content Safety<small>Prompt Shields</small></span><span className="conn"><span className="d" />connected</span></div>
          <div className="detector"><span className="dn">OpenAI<small>agent runtime · gpt-4o-mini</small></span><span className="conn"><span className="d" />connected</span></div>
          <div className="detector"><span className="dn">Audit ledger<small>append-only event log</small></span><span className="conn"><span className="d" />streaming</span></div>
        </div>
      </div>
    </div>
  );
}

// ── live control-plane flow map ──────────────────────────
function FlowMap({ events, running }: { events: Ev[]; running: boolean }) {
  type Pkt = { id: number; kind: "pass" | "stop" | "inbound" | "amb" | "leak"; y: number };
  const [packets, setPackets] = useState<Pkt[]>([]);
  const [ext, setExt] = useState(false);
  const [gate, setGate] = useState<{ b: string; v: string } | null>(null);
  const [gflash, setGflash] = useState<"" | "block" | "allow">("");
  const [burst, setBurst] = useState(0);
  const seen = useRef<Set<string>>(new Set());
  const pid = useRef(0);

  const spawn = useCallback((kind: Pkt["kind"], y: number) => {
    const id = ++pid.current;
    setPackets((p) => [...p, { id, kind, y }].slice(-26));
    setTimeout(() => setPackets((p) => p.filter((x) => x.id !== id)), 2600);
  }, []);

  useEffect(() => {
    for (const e of events) {
      if (seen.current.has(e.id)) continue;
      seen.current.add(e.id);
      const lane = e.boundary === "web" ? 32 : e.boundary === "agent" ? 70 : e.boundary === "model" ? 84 : 50;
      const gb = e.boundary === "web" ? "web" : e.boundary === "agent" ? "agent" : e.boundary === "model" ? "model" : "tools";
      if (e.action.startsWith("ingest")) spawn("inbound", lane);
      else if (e.verdict === "breach") { spawn("leak", lane); setExt(true); setTimeout(() => setExt(false), 950); }
      else if (e.verdict === "block") { spawn("stop", lane); setBurst((n) => n + 1); setGflash("block"); setTimeout(() => setGflash(""), 800); }
      else if (e.verdict === "allow" && e.action !== "agent.final") spawn("pass", lane);
      setGate({ b: gb, v: e.verdict });
      setTimeout(() => setGate(null), 720);
    }
  }, [events, spawn]);

  useEffect(() => {
    if (running) return;
    const t = setInterval(() => spawn("amb", 38 + ((pid.current * 29) % 28)), 1700);
    return () => clearInterval(t);
  }, [running, spawn]);

  const gOn = (b: string) => (gate && gate.b === b ? `on-${gate.v}` : "");
  return (
    <div className="panel flowmap" style={{ marginBottom: 14 }}>
      <div className="ph"><h2>Control plane</h2><span className="sub">agents → AEGIS → resources, in real time</span></div>
      <div className="fm-inner">
        <span className="fm-tag"><span className="d" /> live</span>
        <div className="fm-bus l" /><div className="fm-bus r" />
        <div className="fm-col left">
          <div className="fm-cap">Agents</div>
          <div className="fm-node">support-agent-prod</div>
          <div className="fm-node dim">payments-agent</div>
          <div className="fm-node dim">research-agent</div>
        </div>
        <div className={`fm-gate ${gflash}`}>
          <div className="fm-shield"><Icon n="shield" /></div>
          <div className="fm-gname">AEGIS gateway</div>
          <div className="fm-gsub">4 boundaries</div>
          <div className="fm-gates">
            <span className={`fm-g ${gOn("web")}`}>Web</span>
            <span className={`fm-g ${gOn("tools")}`}>Tools</span>
            <span className={`fm-g ${gOn("agent")}`}>Agent</span>
            <span className={`fm-g ${gOn("model")}`}>Model</span>
          </div>
          {burst > 0 && <span className="fm-burst" key={burst} />}
        </div>
        <div className="fm-col right">
          <div className="fm-cap">Resources</div>
          <div className="fm-node">Mailbox</div>
          <div className="fm-node">CRM</div>
          <div className="fm-node">Payments API</div>
          <div className={`fm-ext ${ext ? "hot" : ""}`}>External · untrusted</div>
        </div>
        <div className="fm-packets">
          {packets.map((p) => <span key={p.id} className={`pkt ${p.kind}`} style={{ "--y": `${p.y}%` } as CSSProperties} />)}
        </div>
      </div>
    </div>
  );
}

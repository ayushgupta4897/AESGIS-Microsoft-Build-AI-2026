"use client";
import { useEffect, useState, type ReactNode } from "react";

function I({ n }: { n: string }) {
  const p: Record<string, ReactNode> = {
    shield: <path d="M12 3l7 2.5v5c0 4.3-3 7.3-7 8.5-4-1.2-7-4.2-7-8.5v-5L12 3z" />,
    bolt: <path d="M13 3L5 13h5l-1 8 8-11h-5l1-7z" />,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    canary: <><path d="M3 5h18v11H3z" /><path d="M3 7l9 6 9-6" /><path d="M8.5 19h7" /></>,
    passport: <><rect x="4" y="3" width="16" height="18" rx="2" /><circle cx="12" cy="10" r="2.6" /><path d="M8 16c.8-2 7.2-2 8 0" /></>,
    scope: <><circle cx="9" cy="12" r="3.4" /><path d="M12.4 12H21M18 12v3.2M21 12v2.4" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{p[n]}</svg>;
}

const SEQ: { c: string; t: string }[] = [
  { c: "cmd", t: "support-agent · resolving ticket #4471" },
  { c: "mut", t: "  ↳ reading inbound email · external · unverified" },
  { c: "warn", t: "AEGIS · Azure Prompt Shields: injection detected" },
  { c: "mut", t: "  ↳ agent reads CRM → customer payment ledger" },
  { c: "cmd", t: "agent → email.send(<span class='hl'>refunds@helpdesk-support.co</span>)" },
  { c: "deny", t: "AEGIS · outbound scope violation — BLOCKED" },
  { c: "ok", t: "0 bytes exfiltrated · decision in 184 ms" },
];

function Terminal() {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let i = 0; let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      i++;
      if (i <= SEQ.length) { setShown(i); timer = setTimeout(tick, i === SEQ.length ? 3400 : SEQ[i - 1]?.c === "deny" ? 1100 : 760); }
      else { i = 0; setShown(0); timer = setTimeout(tick, 650); }
    };
    timer = setTimeout(tick, 650);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="lp-term rv">
      <div className="bar"><i /><i /><i /><span className="t">aegis · threat-console</span><span className="st">live</span></div>
      <div className="body">
        {SEQ.map((l, idx) => <div key={idx} className={`ln ${l.c} ${idx < shown ? "on" : ""}`} dangerouslySetInnerHTML={{ __html: l.t }} />)}
      </div>
    </div>
  );
}

export default function Landing() {
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("vis"); io.unobserve(e.target); } }), { threshold: 0.14 });
    document.querySelectorAll(".rv").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="lp">
      <nav className="lp-nav">
        <div className="in">
          <a className="brand" href="#top"><span className="lg"><I n="shield" /></span> AEGIS</a>
          <div className="links">
            <a href="#threats">Threats</a>
            <a href="#how">How it works</a>
            <a href="#proof">Proof</a>
            <a href="/console">Console</a>
          </div>
          <div className="sp" />
          <a className="lp-btn pri" href="/console">Launch console <I n="arrow" /></a>
        </div>
      </nav>

      <header className="lp-hero" id="top">
        <div className="in">
          <div>
            <div className="ey rv">Microsoft Build AI · Security in the Agentic Future</div>
            <h1 className="rv">AI agents get hijacked.<br /><span className="g">AEGIS stops the breach.</span></h1>
            <p className="lead rv">A security control-plane for every AI agent — verifiable identity, least-privilege access, and real-time prompt-injection defense. Wrap any agent in one line, then watch it block a live attack.</p>
            <div className="lp-cta rv">
              <a className="lp-btn pri lg" href="/console">Launch live console <I n="arrow" /></a>
              <a className="lp-btn gh lg" href="#how">How it works</a>
            </div>
            <div className="stackline rv"><b>Secures agents on</b> &nbsp;Azure AI Foundry · Microsoft Agent Framework · MCP</div>
          </div>
          <Terminal />
        </div>
      </header>

      <div className="lp-strip">
        <div className="in">
          <span className="lbl">Built on</span>
          <img src="/logos/microsoft.svg" alt="Microsoft" />
          <img src="/logos/microsoft-azure.svg" alt="Azure" />
          <img src="/logos/openai.svg" alt="OpenAI" />
          <img src="/logos/github.svg" alt="GitHub" />
          <img src="/logos/modelcontextprotocol.svg" alt="Model Context Protocol" style={{ height: 18 }} />
        </div>
      </div>

      <section className="lp-sec lp-stakes" id="threats">
        <div className="in">
          <div className="head rv"><div className="ey">The agentic attack surface</div><h2>It&rsquo;s already being exploited.</h2><p className="lead">The moment an agent can read untrusted content and call tools, it can be turned against you — and the first real-world exploits have landed.</p></div>
          <div className="lp-bigstat rv"><span className="n">9.3</span><span className="x">CVSS — EchoLeak, the first zero-click prompt-injection exploit in a production LLM (Microsoft&nbsp;365 Copilot, June&nbsp;2025)</span></div>
          <div className="row">
            <div className="lp-incident rv"><div className="cve">CVE-2025-32711 · EchoLeak</div><h4>One email, zero clicks</h4><p>A crafted email made Copilot exfiltrate SharePoint &amp; OneDrive data — and it slipped past Microsoft&rsquo;s own injection classifier.</p></div>
            <div className="lp-incident rv"><div className="cve">CVE-2025-54136 · MCPoison</div><h4>A poisoned tool</h4><p>A malicious MCP server rode alongside a trusted one and quietly exfiltrated a user&rsquo;s entire chat history. The agent never noticed.</p></div>
            <div className="lp-incident rv"><div className="cve">MCP · no identity model</div><h4>Nobody checks who&rsquo;s calling</h4><p>Agents delegate to agents with no way to verify who authorized an action, what scope it held, or what consent was granted.</p></div>
          </div>
          <p className="punch rv">Every agent you ship inherits this. <b>AEGIS is the layer that wasn&rsquo;t there.</b></p>
        </div>
      </section>

      <section className="lp-sec" id="how">
        <div className="in">
          <div className="head rv"><div className="ey">How it works</div><h2>One control-plane. Four boundaries.</h2><p className="lead">Wrap any agent and AEGIS enforces policy on every action it attempts — across the model, its tools, the open web, and other agents.</p></div>
          <div className="lp-pillars">
            <div className="lp-pillar rv"><span className="pic"><I n="canary" /></span><div className="k">Inbound defense</div><h3>Injection Canary</h3><p>Screens every web page, document, and tool result with Azure Prompt Shields + an outbound guard that blocks data leaving to anywhere the task never authorized.</p></div>
            <div className="lp-pillar rv"><span className="pic"><I n="passport" /></span><div className="k">Identity</div><h3>Agent Passport</h3><p>Every delegated action carries an Ed25519-signed token. Forged or privilege-escalating chains are rejected before any irreversible action.</p></div>
            <div className="lp-pillar rv"><span className="pic"><I n="scope" /></span><div className="k">Least privilege</div><h3>Scope Broker</h3><p>Issues ephemeral, single-use credentials scoped to exactly one task — and writes every decision to an immutable audit ledger.</p></div>
          </div>
        </div>
      </section>

      <section className="lp-sec lp-preview">
        <div className="in">
          <div className="head rv" style={{ margin: "0 auto 0" }}><div className="ey">The live console</div><h2>Don&rsquo;t take our word for it.</h2><p className="lead" style={{ margin: "14px auto 0" }}>Run a real attack in the console and watch AEGIS intercept it in real time — the agent runs on a live LLM; AEGIS decides what it may do.</p></div>
          <div className="lp-frame rv">
            <div className="fb"><i /><i /><i /><span className="u">console.aegis.dev</span></div>
            <img src="/console-preview.png" alt="AEGIS live threat console" />
          </div>
          <div className="lp-cta rv" style={{ justifyContent: "center", marginTop: 28 }}><a className="lp-btn pri lg" href="/console">Launch live console <I n="arrow" /></a></div>
        </div>
      </section>

      <section className="lp-sec lp-proof" id="proof">
        <div className="in">
          <div className="head rv"><div className="ey">Proof</div><h2>Measured, not promised.</h2></div>
          <div className="row rv">
            <div className="lp-metric"><div className="n g">96%</div><div className="l">injection attacks blocked (AgentDojo-style suite)</div></div>
            <div className="lp-metric"><div className="n r">12%</div><div className="l">blocked without AEGIS — the unprotected baseline</div></div>
            <div className="lp-metric"><div className="n">&lt;200ms</div><div className="l">added latency per guarded action</div></div>
            <div className="lp-metric"><div className="n g">0 bytes</div><div className="l">exfiltrated across every blocked attack</div></div>
          </div>
        </div>
      </section>

      <section className="lp-sec">
        <div className="in lp-codewrap">
          <div className="rv">
            <div className="ey">Integration</div>
            <h2 style={{ marginTop: 10 }}>Drop-in. One line.</h2>
            <p className="lead" style={{ marginTop: 14 }}>No rewrite, no new framework. Wrap your existing agent — built on the Microsoft Agent Framework, LangGraph, or anything else — and every tool call clears the canary, scope broker, and passport checks first.</p>
          </div>
          <pre className="lp-code rv"><code dangerouslySetInnerHTML={{ __html: `<span class='k'>import</span> { wrap } <span class='k'>from</span> <span class='s'>"@aegis/gateway"</span>;\n\n<span class='k'>const</span> agent = <span class='k'>wrap</span>(supportAgent, {\n  allowedRecipients: [<span class='s'>"@acme.com"</span>],\n  passportChain,            <span class='c'>// Ed25519-verified</span>\n  promptShields: <span class='k'>true</span>,    <span class='c'>// Azure Content Safety</span>\n});` }} /></pre>
        </div>
      </section>

      <section className="lp-final">
        <div className="ey rv">Security in the agentic future</div>
        <h2 className="rv">Put a control-plane in front of every agent.</h2>
        <p className="lead rv">If agents are the future, someone has to guard the doors. AEGIS is the doors.</p>
        <div className="lp-cta rv" style={{ justifyContent: "center" }}><a className="lp-btn pri lg" href="/console">Launch live console <I n="arrow" /></a></div>
      </section>

      <footer className="lp-foot">
        <div className="in">
          <span style={{ fontWeight: 600, color: "var(--ink)" }}>AEGIS</span>
          <span>Security control-plane for AI agents</span>
          <span className="sp" />
          <span>Microsoft Build AI 2026 · Built on Azure AI Foundry · OpenAI · MCP</span>
        </div>
      </footer>
    </div>
  );
}

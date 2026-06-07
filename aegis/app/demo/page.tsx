import type { Metadata } from "next";
import type { CSSProperties } from "react";

export const metadata: Metadata = {
  title: "AEGIS — Live Demo",
  description: "Watch AEGIS stop a live prompt-injection attack against a real LLM agent — monitor mode breaches, enforce mode blocks. Built on Azure AI Content Safety.",
};

const wrap: CSSProperties = {
  minHeight: "100vh",
  background: "radial-gradient(120% 120% at 12% 0%, #faf8f2 0%, #f4f1ea 46%, #efeae0 100%)",
  color: "#191a1d",
  fontFamily: "var(--font-sans), system-ui, sans-serif",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "40px 24px 64px",
};

export default function DemoPage() {
  return (
    <main style={wrap}>
      <div style={{ width: "100%", maxWidth: 1060 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 26 }}>
          <span style={{ width: 34, height: 34, borderRadius: 9, background: "#191a1d", display: "grid", placeItems: "center" }}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#f4f1ea" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 2.5v5c0 4.3-3 7.3-7 8.5-4-1.2-7-4.2-7-8.5v-5L12 3z" /></svg>
          </span>
          <b style={{ fontSize: 19, letterSpacing: "-0.01em" }}>AEGIS</b>
          <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: "#8c8a80", border: "1px solid #dcd6c9", borderRadius: 6, padding: "3px 8px" }}>demo</span>
          <span style={{ flex: 1 }} />
          <a href="/" style={{ fontSize: 14, color: "#56554f", textDecoration: "none" }}>Home</a>
          <a href="/console" style={{ fontSize: 14, color: "#0f7a5a", fontWeight: 600, textDecoration: "none" }}>Launch console →</a>
        </div>

        <div style={{ fontFamily: "var(--font-mono), monospace", fontSize: 13, letterSpacing: "0.28em", textTransform: "uppercase", color: "#8c8a80", marginBottom: 12 }}>
          Microsoft Build AI · 2026
        </div>
        <h1 style={{ fontSize: 44, lineHeight: 1.05, letterSpacing: "-0.03em", fontWeight: 600, margin: "0 0 14px", maxWidth: 820 }}>
          Watch AEGIS stop a live attack.
        </h1>
        <p style={{ fontSize: 18, lineHeight: 1.5, color: "#56554f", maxWidth: 720, margin: "0 0 26px" }}>
          A real LLM agent reads a poisoned support ticket. With enforcement off, the customer&apos;s payment ledger is exfiltrated — a breach. One toggle, and AEGIS blocks it at the tool boundary. Zero bytes leave.
        </p>

        <div style={{ borderRadius: 16, overflow: "hidden", border: "1px solid #dcd6c9", boxShadow: "0 30px 70px -30px rgba(25,26,29,0.4)", background: "#000" }}>
          <video
            controls
            playsInline
            preload="metadata"
            poster="/demo-poster.png"
            style={{ width: "100%", display: "block" }}
          >
            <source src="/demo.mp4" type="video/mp4" />
          </video>
        </div>

        <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginTop: 18, fontFamily: "var(--font-mono), monospace", fontSize: 13, color: "#8c8a80", letterSpacing: "0.02em" }}>
          <span>2 min 42 sec</span>
          <span>·</span>
          <span style={{ color: "#0f7a5a" }}>Live LLM agent</span>
          <span>·</span>
          <span style={{ color: "#0f7a5a" }}>Azure Prompt Shields</span>
          <span>·</span>
          <span style={{ color: "#0f7a5a" }}>Ed25519 passports</span>
        </div>

        <div style={{ marginTop: 34, display: "flex", gap: 14, flexWrap: "wrap" }}>
          <a href="/console" style={{ background: "#191a1d", color: "#f4f1ea", padding: "13px 22px", borderRadius: 10, fontWeight: 600, fontSize: 15, textDecoration: "none" }}>Try the live console</a>
          <a href="/demo.mp4" download style={{ border: "1px solid #dcd6c9", color: "#191a1d", padding: "13px 22px", borderRadius: 10, fontWeight: 600, fontSize: 15, textDecoration: "none" }}>Download MP4</a>
        </div>
      </div>
    </main>
  );
}

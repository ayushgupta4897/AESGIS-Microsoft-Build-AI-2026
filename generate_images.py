#!/usr/bin/env python3
"""Generate AEGIS pitch visuals with OpenAI gpt-image-2 (no fallback model)."""
import base64, json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "assets", "img")
os.makedirs(OUT, exist_ok=True)

def api_key():
    env = os.path.join(ROOT, ".env")
    with open(env) as f:
        for line in f:
            line = line.strip()
            if line.startswith("OPENAI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("OPENAI_API_KEY not found in .env")

# Shared art direction. NO text in images; all copy is rendered in HTML.
STYLE = (
    " RENDER STYLE: fine-line intaglio engraving in the manner of antique banknote vignettes, "
    "security paper, vintage passport seals and 19th-century patent diagrams. Delicate hand-engraved "
    "cross-hatched linework. Printed on warm light stone-grey paper (hex #ECEDE8) carrying a faint "
    "guilloche security-pattern texture. Ink lines in deep pine green (#13402E) and charcoal (#171A18). "
    "A single restrained accent of muted crimson (#AE3A2C) used ONLY for danger, threat or breach "
    "elements. Flat 2D, NO photorealism, NO 3D render, NO glow, NO neon, NO gradient haze. Elegant, "
    "institutional, premium, editorial. Strong centered composition with generous negative space. "
    "ABSOLUTELY NO text, no letters, no numbers, no words, no captions, no signage anywhere."
)

IMAGES = {
    "hero": ("1536x1024",
        "A monumental allegorical engraving for a title page: a grand classical gateway / border "
        "checkpoint arch at the center, its keystone bearing a stylized aegis shield emblem fused with "
        "fine circuit tracery. A flowing river of small uniform abstract agent figures (simple geometric "
        "humanoid glyphs) streams in from the right toward the gate; most pass cleanly through to the left "
        "in calm pine-green line, while ONE figure at the threshold is intercepted, marked in muted crimson, "
        "and turned back. Concentric guilloche ripples radiate from the gate like a wax seal. Awe-inspiring, "
        "symmetrical, the centerpiece of a grand title page."),
    "seal": ("1024x1024",
        "A single ornate circular emblem and wax-seal medallion for a security authority: a stylized aegis "
        "shield at the center overlaid with a delicate keyhole and concentric guilloche rosette rings, framed "
        "by an engraved laurel border. Symmetrical, crest-like, a standalone mark."),
    "threat_echoleak": ("1536x1024",
        "An allegorical engraving of a silent zero-click breach: a calm, trusting mechanical oracle automaton "
        "head in pine-green line on the left receives a single sealed envelope that carries a concealed thorned "
        "vine creeping out of it, rendered in muted crimson; from the back of the automaton a thin stream of "
        "small documents and keys is being quietly siphoned away into the letter's shadow. A sense of invisible, "
        "effortless compromise. Mostly green line, crimson only on the thorn and the exfiltration stream."),
    "moneyshot_blocked": ("1536x1024",
        "A close dramatic engraving of a border seal at the instant of interception: an incoming barbed crimson "
        "payload, a thorned arrow-like glyph, strikes a finely engraved protective seal membrane and is stopped "
        "dead, shattering into fragments; behind the seal, orderly legitimate green flows continue undisturbed. "
        "The seal carries guilloche detail and a small shield motif. Conveys a decisive DENIED. Crimson only on "
        "the shattered payload."),
    "passport": ("1024x1280",
        "An engraving of an official identity credential for a machine agent, like an ornate passport or charter "
        "page: a central oval guilloche portrait window containing a simple abstract agent glyph instead of a "
        "face, surrounded by intricate security lattice, an embossed shield stamp in a corner, a wax seal with a "
        "ribbon, and a fine flourishing signature line (no actual letters). Authentic, premium, governmental."),
    "delegation_chain": ("1536x864",
        "An engraving of a chain of identical wax-sealed tokens passed hand to hand along a row of stylized hands "
        "and links, left to right, each seal verifying the next; ONE link in the middle is cracked and corrupted, "
        "rendered in muted crimson, being rejected and turned back by the following seal. A verifiable chain of "
        "custody with a single forged link caught."),
    "scope_broker": ("1024x1024",
        "A symmetrical engraving contrasting two key-rings divided by a delicate balance-scale motif: on one side "
        "an enormous sprawling overgrown ring crowded with countless keys and tangled thorns with a faint crimson "
        "tinge (excessive access); on the other side a single small precise key tied to a tiny hourglass and a "
        "neat seal in calm green (least privilege)."),
    "footprint_graph": ("1536x864",
        "An engraving of two contrasting network constellations side by side: on the LEFT a vast dense sprawling "
        "web of many nodes and lines filling the space, ominous, with a faint crimson tinge, representing total "
        "reach; on the RIGHT a tiny tightly bounded cluster of just two or three nodes enclosed in a protective "
        "engraved ring, calm green, representing minimal scoped reach. Stark visual asymmetry."),
    "architecture": ("1536x1024",
        "A precise engraved cross-section in the style of an antique patent illustration: a central protected core "
        "bearing a small shield emblem, surrounded by four ornate concentric gateway portals at the cardinal "
        "points, each a distinct checkpoint; fine directional flow lines enter through the gates. Symmetrical, "
        "technical, blueprint-like but engraved on stone paper, annotated only with tiny iconic glyphs, no letters."),
    "scenario_ticket": ("1024x1024",
        "An engraving vignette of a support-desk service ticket and docket card with a small concealed serpent "
        "coiled inside its folds rendered in muted crimson, hinting at a hidden malicious instruction; the rest in "
        "calm green linework. Case-file feel."),
    "scenario_tool": ("1024x1024",
        "An engraving vignette of an ornate mechanical plug-in tool module shown in cutaway to reveal a concealed "
        "barbed hook hidden inside its housing, rendered in muted crimson, a supply-chain poisoning metaphor; the "
        "rest in calm green linework."),
    "closing": ("1536x864",
        "A triumphant closing engraving: a large central aegis shield seal casts a protective engraved canopy over "
        "a small orderly constellation of distinct abstract service modules and agent glyphs beneath it, all in calm "
        "pine-green, secure and orderly, with concentric guilloche rays. Confident and resolved, no threat present."),
}

def generate(name, size, prompt, key):
    body = json.dumps({
        "model": "gpt-image-2",
        "prompt": prompt + STYLE,
        "size": size,
        "quality": "high",
        "output_format": "png",
        "n": 1,
    }).encode()
    req = urllib.request.Request(
        "https://api.openai.com/v1/images/generations",
        data=body,
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
        method="POST",
    )
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=600) as r:
        data = json.loads(r.read())
    b64 = data["data"][0]["b64_json"]
    path = os.path.join(OUT, name + ".png")
    with open(path, "wb") as f:
        f.write(base64.b64decode(b64))
    print(f"  OK  {name:18s} {size:10s} {time.time()-t0:6.1f}s  {os.path.getsize(path)//1024} KB", flush=True)

def main():
    key = api_key()
    targets = sys.argv[1:] or list(IMAGES.keys())
    print(f"Generating {len(targets)} image(s) with gpt-image-2 -> {OUT}", flush=True)
    failed = []
    for name in targets:
        if name not in IMAGES:
            print(f"  ??  unknown image '{name}'", flush=True); continue
        size, prompt = IMAGES[name]
        try:
            generate(name, size, prompt, key)
        except urllib.error.HTTPError as e:
            print(f"  ERR {name}: HTTP {e.code} {e.read().decode()[:300]}", flush=True); failed.append(name)
        except Exception as e:
            print(f"  ERR {name}: {e}", flush=True); failed.append(name)
    print(f"Done. {len(targets)-len(failed)} ok, {len(failed)} failed: {failed}", flush=True)
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()

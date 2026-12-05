"""Portfolio knowledge base: loading, BM25 retrieval and the curated demo answers.

This mirrors frontend/js/assistant.js so demo answers are identical whether they
come from the browser or from this server. Pure Python — no third-party deps.
"""
from __future__ import annotations

import json
import math
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

STOP = set(
    "a an the is are was were be been of to in on for and or with what whom how why when where which does do did can "
    "could his he him her she it its this that these those me you your tell explain give show list any some much many "
    "has have had i my please".split()
)


def tokens(text: str) -> list[str]:
    text = unicodedata.normalize("NFKD", text.lower())
    out = []
    for t in re.findall(r"[a-z0-9+#.]+", text):
        t = t.rstrip(".")
        if not t or t in STOP:
            continue
        if len(t) > 4 and t.endswith("s"):
            t = t[:-1]
        out.append(t)
    return out


@dataclass
class Doc:
    id: str
    title: str
    text: str
    answer: str | None
    toks: list[str] = field(default_factory=list)


def project_answer(p: dict) -> str:
    links = [f"[GitHub]({p['links']['github']})"]
    if p["links"].get("demo"):
        links.append(f"[Live demo]({p['links']['demo']})")
    feats = "\n".join("- " + f for f in p["features"][:4])
    return (
        f"**{p['name']}** — {p['tagline']}\n\n**Problem:** {p['problem']}\n\n**Solution:** {p['solution']}\n\n"
        f"{feats}\n\n**Stack:** {', '.join(p['stack'])}\n\n{' · '.join(links)}"
    )


def skill_answer(s: dict, g: dict, P: dict) -> str:
    by_id = {p["id"]: p["name"] for p in P["projects"]}
    names = [by_id[i] for i in s.get("projects", []) if i in by_id]
    out = f"**{s['name']}** ({g['name']}) — {s['use']}\n\n**How Spandan has used it:** {s['applied']}"
    if names:
        out += f"\n\n**Projects:** {', '.join(names)}"
    return out


class KnowledgeBase:
    def __init__(self, path: Path):
        self.P = json.loads(Path(path).read_text(encoding="utf-8"))
        self.docs: list[Doc] = []
        P = self.P

        def add(id_, title, text, answer):
            self.docs.append(Doc(id_, title, text, answer, tokens(title + " " + text)))

        for p in P["projects"]:
            add("project:" + p["id"], p["name"],
                " ".join([p["tagline"], p["category"], p["problem"], p["solution"], ". ".join(p["features"]),
                          " ".join(p["stack"]), ". ".join(p.get("verified", []))]),
                project_answer(p))
        for g in P["skills"]:
            for s in g["items"]:
                add("skill:" + s["name"], s["name"], f"{g['name']} {s['use']} {s['applied']}", skill_answer(s, g, P))
        for a in P["achievements"]:
            add("achievement:" + a["id"], a["title"], f"{a['kind']} {a['body']}", f"**{a['title']}** ({a['kind']}, {a['year']})\n\n{a['body']}")
        for e in P["experience"]:
            hl = "\n".join("- " + h for h in e["highlights"])
            add("experience", e["company"], f"{e['role']} {e['product']} {' '.join(e['highlights'])} metrics F1 latency",
                f"**{e['role']} — {e['company']}** ({e['period']}, {e['mode']})\n\n{e['summary']}\n\n{hl}")
        for e in P["education"]:
            add("education:" + e["school"], e["school"], f"{e['degree']} {e['detail']} {e['period']}",
                f"**{e['degree']}** — {e['school']} ({e['period']}). {e['detail']}.")
        for f in P["assistant"]["faqs"]:
            add("faq:" + f["id"], f["id"], " ".join(f["keys"]) + " " + f["answer"], f["answer"])

        n = len(self.docs)
        self.avg = sum(len(d.toks) for d in self.docs) / n
        self.df: dict[str, int] = {}
        for d in self.docs:
            for t in set(d.toks):
                self.df[t] = self.df.get(t, 0) + 1

    # ---------------- retrieval ----------------
    def search(self, query: str, k: int = 6, k1: float = 1.4, b: float = 0.75) -> list[tuple[Doc, float]]:
        qt = tokens(query)
        if not qt:
            return []
        n = len(self.docs)
        hits = []
        for d in self.docs:
            score = 0.0
            for t in qt:
                tf = d.toks.count(t)
                if not tf:
                    continue
                df = self.df.get(t, 0)
                idf = math.log(1 + (n - df + 0.5) / (df + 0.5))
                score += idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * len(d.toks) / self.avg))
            if score > 0:
                hits.append((d, score))
        hits.sort(key=lambda h: -h[1])
        return hits[:k]

    def context_for(self, query: str, k: int = 6) -> tuple[str, list[str]]:
        """Grounding context for the LLM: profile summary + top-k retrieved documents."""
        P = self.P
        profile = next(f["answer"] for f in P["assistant"]["faqs"] if f["id"] == "who")
        contact = next(f["answer"] for f in P["assistant"]["faqs"] if f["id"] == "contact")
        hits = [d for d, _ in self.search(query, k) if not d.id.startswith("faq:who")]
        blocks = [f"[Profile]\n{profile}", f"[Contact]\n{contact}"]
        blocks += [f"[{d.title}]\n{d.answer or d.text}" for d in hits]
        return "\n\n".join(blocks), [d.title for d in hits if not d.id.startswith("faq:")]

    # ---------------- demo mode (no LLM) ----------------
    ALIASES = {
        "research-agent": ["research agent", "design research", "synthesis agent", "persona"],
        "hierarchical-ai": ["hierarchical", "memory tree"],
        "tds-virtual-ta": ["virtual ta", "teaching assistant", "tds"],
        "edu-counsel": ["edu counsel", "educounsel", "edu-counsel", "stream recommendation"],
        "pharmacy": ["pharmacy", "inventory"], "docusense": ["docusense", "docu sense"],
        "sellsense": ["sellsense", "sell sense"], "frameflow": ["frameflow", "frame flow", "subtitle"],
        "nyayamate": ["nyayamate", "nyaya", "legal"], "uxlens": ["uxlens", "ux lens"], "linguabridge": ["linguabridge", "lingua"],
    }

    def demo_answer(self, q: str) -> tuple[str, list[str]]:
        P = self.P
        ql = " " + re.sub(r"[^a-z0-9+#. -]", " ", q.lower()) + " "
        qt = tokens(q)
        best, bs = None, 0
        for f in P["assistant"]["faqs"]:
            sc = 0
            for k in f["keys"]:
                kn = (tokens(k) or [k])[0]
                if any(t == kn or (len(kn) > 3 and len(t) > 3 and (t.startswith(kn) or kn.startswith(t))) for t in qt):
                    sc += 1
            if sc > bs:
                best, bs = f, sc
        proj = next((p for p in P["projects"]
                     if f" {p['name'].lower()} " in ql or p["id"] in ql or any(a in ql for a in self.ALIASES.get(p["id"], []))), None)
        skill = None
        for g in P["skills"]:
            for s in g["items"]:
                n = s["name"].lower()
                if skill is None and len(n) > 2 and re.search(r"(^|[^a-z])" + re.escape(n) + r"([^a-z]|$)", ql):
                    skill = (s, g)
        if proj and not (best and best["id"] == "triagent" and proj["id"] == "triagent") and not (best and bs >= 2 and best["id"] == "strongest"):
            return project_answer(proj), [proj["name"]]
        if best and bs >= 2:
            return best["answer"], ["Curated answer"]
        if skill:
            return skill_answer(skill[0], skill[1], P), [skill[0]["name"]]
        if best:
            return best["answer"], ["Curated answer"]
        hits = [h for h in self.search(q, 3) if not h[0].id.startswith("faq:")]
        if hits and hits[0][1] > 1.2:
            d = hits[0][0]
            return d.answer or d.text[:420], [h[0].title for h in hits]
        return ("I couldn't find that in Spandan's portfolio, and in demo mode I only answer from it. "
                "Try asking about his projects, skills, experience, patent or how to contact him."), []

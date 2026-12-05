"""Run: python -m pytest backend/tests  (or: python backend/tests/test_knowledge.py)"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from knowledge import KnowledgeBase  # noqa: E402

kb = KnowledgeBase(ROOT / "frontend" / "data" / "portfolio.json")

CASES = {
    "Who is Spandan?": "Industrial Design",
    "Explain his strongest AI projects": "Triagent",
    "What technologies does he use?": "FastAPI",
    "What is Triagent?": "LangGraph",
    "Tell me about his patent": "Speech-to-Sign",
    "What makes his background unique?": "Industrial Design",
    "How can I contact him?": "spandanbhoi2004@gmail.com",
    "Has he used Redis?": "Triagent",
    "Tell me about UXLens": "Nielsen",
    "What was his F1 score?": "93.8%",
    "Which projects use ChromaDB": "Design Research Synthesis Agent",
}


def test_demo_answers():
    for q, must in CASES.items():
        a, _ = kb.demo_answer(q)
        assert must in a, (q, a[:120])


def test_unknown_is_honest():
    a, src = kb.demo_answer("What is the weather in Paris?")
    assert "couldn't find" in a and src == []


def test_context_is_grounded():
    ctx, sources = kb.context_for("Tell me about SellSense forecasting")
    assert "SellSense AI" in ctx and "[Profile]" in ctx and "SellSense AI" in sources


def test_every_project_has_real_github_link():
    for p in kb.P["projects"]:
        assert p["links"]["github"].startswith("https://github.com/SpandanBhoiIITM/")


if __name__ == "__main__":
    test_demo_answers(); test_unknown_is_honest(); test_context_is_grounded(); test_every_project_has_real_github_link()
    print("all knowledge tests passed")

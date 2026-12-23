"""Deterministic check that a model-written answer says nothing the evidence doesn't.

It runs on every generated answer. A failure triggers one rewrite, then a fallback that quotes the verified
passages directly. It is deliberately strict: a false alarm costs some style, a miss invents a fact.
"""

import re
from collections.abc import Iterable

from app.agents.state import Evidence, Verification

CITATION = re.compile(r"\[(\d+)\]")
URL = re.compile(r"(?:https?://|www\.)[^\s)\]>,]+", re.I)
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
NUMBER = re.compile(r"(?<![\w.])\d[\d,]*(?:\.\d+)?%?")
NEGATION = re.compile(r"\b(no|not|n't|never|none|isn't|hasn't|doesn't|without|yet|unable|can't|cannot)\b|n't\b", re.I)
CLAIMS = [  # wording that asserts a career fact -> stems the evidence must contain
    (
        r"\b(work(ed|s|ing)?|intern(ed|ing|s)?|employed)\s+(at|for)\b|\bemployee\b",
        ("work at", "employ", "intern at", " at "),
    ),
    (r"\bcertifi\w+", ("certifi",)),
    (r"\b(c?gpa|grade point)\b", ("gpa",)),
    (r"\bgraduat\w+", ("graduat",)),
    (r"\b(bachelor|master|b\.?\s?tech|phd|degree)\b", ("bachelor", "master", "tech", "phd", "degree")),
    (r"\byears? of experience\b", ("years of experience",)),
    (r"\b(senior|lead|principal) (software|engineer|developer)", ("senior", "lead", "principal")),
    (r"\b(patent|publish(ed)? (a )?paper|research paper)\w*", ("patent", "paper")),
    (r"\b(expert|mastery|proficient)\b", ("expert", "mastery", "proficient")),
]
TECH = set(
    """angular vue svelte django flask laravel rails golang rust kotlin swift scala ruby php c# .net azure gcp aws
kubernetes docker terraform ansible jenkins kafka rabbitmq redis elasticsearch cassandra dynamodb firebase supabase graphql
grpc tensorflow keras pytorch langchain langgraph llamaindex openai anthropic gpt-4 gpt chatgpt llama mistral groq huggingface
pinecone weaviate chroma pgvector mongodb postgresql mysql sqlite oracle spark hadoop airflow snowflake node.js express
fastapi next.js typescript java python react prometheus grafana prisma socket.io electron opencv sql nginx linux""".split()
)
NEUTRAL = {
    "i",
    "ai",
    "ml",
    "api",
    "apis",
    "rithwik",
    "akula",
    "bitfolio",
    "the",
    "he",
    "his",
    "portfolio",
    "project",
    "projects",
}


def _known(term: str, corpus: str) -> bool:
    return re.search(rf"(?<![\w]){re.escape(term.lower())}(?!\w)", corpus) is not None


DENIAL = re.compile(
    r"\b(?:do(?:es)? not|don't|doesn't|no) (?:\w+ ){0,3}?(?:information|mention|details?|record)\b", re.I
)


def denies_everything(answer: str, evidence: list[Evidence]) -> bool:
    """True when the opening sentence says nothing is known, although known facts were supplied."""
    opening = re.split(r"(?<=[.!?])\s+|\n+", answer.strip())[0]
    return bool(DENIAL.search(opening)) and any(not e.missing for e in evidence)


def verify(answer: str, evidence: list[Evidence], names: Iterable[str] = ()) -> Verification:
    """`names` are other names of the projects in question. They may be repeated in the answer."""
    corpus = " ".join([*(f"{e.title} {e.text} {e.url}" for e in evidence), *names]).lower()
    issues: list[str] = []
    numbers = {int(n) for n in CITATION.findall(answer)}
    if bad := [n for n in numbers if not 1 <= n <= len(evidence)]:
        issues.append(f"cites sources that don't exist: {sorted(bad)}")
    if evidence and not numbers and not NEGATION.search(answer):
        issues.append("has no citation")

    for link in URL.findall(answer) + EMAIL.findall(answer):
        if link.lower().rstrip("./") not in corpus:
            issues.append(f"unknown link: {link}")

    body = EMAIL.sub(" ", URL.sub(" ", CITATION.sub(" ", answer)))
    for sentence in re.split(r"(?<=[.!?:])\s+|\n+", body):
        negative = bool(NEGATION.search(sentence))
        for n in NUMBER.findall(sentence):
            if not _known(n.strip(",."), corpus) and n.strip(",.") not in re.findall(r"^\s*(\d+)[.)]", sentence):
                issues.append(f"unsupported number: {n}")
        if negative:
            continue  # "there is no record of work at Google" is allowed to name Google
        for pattern, stems in CLAIMS:
            if (m := re.search(pattern, sentence, re.I)) and not any(s in corpus for s in stems):
                issues.append(f"unsupported claim: {m.group(0)}")
        words = re.findall(r"[A-Za-z][\w+#.&-]*", sentence)
        for i, raw in enumerate(words):
            word = raw.strip(".-&")
            low = re.sub(r"'s$", "", word.lower())
            is_name = i > 0 and word[:1].isupper() or bool(re.search(r"[a-z][A-Z]", word))
            if (is_name or low in TECH) and low not in NEUTRAL and not _known(low, corpus):
                singular = low[:-1] if low.endswith("s") else low + "s"
                if not _known(singular, corpus):
                    issues.append(f"unsupported name: {word}")
    return Verification(passed=not issues, issues=list(dict.fromkeys(issues))[:8])

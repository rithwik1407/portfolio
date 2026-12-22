import pytest

from app.agents.state import Evidence
from app.agents.verifier import verify


@pytest.fixture
def evidence(retriever):
    ids = [
        "project:squadsync:overview",
        "project:squadsync:technologies",
        "project:squadsync:status and links",
        "achievement:krithothon-4",
    ]
    return [
        Evidence(id=i, agent="project", title=(c := retriever.get(i)).title, text=c.text, source=c.source, url=c.url)
        for i in ids
    ]


@pytest.mark.parametrize(
    "answer",
    [
        "SquadSync sends the room ID and password only to the selected players [1].",
        "It uses Express and BullMQ on the backend, with MongoDB for storage [2].",
        "It is live, and the API runs on a free plan [3]. The portfolio doesn't list Kafka.",
        "The code is at https://github.com/rithwik1407/squad_alert [3].",
        "The portfolio has no record of him working at Google.",
        "He won Krithothon 4.0 [4].",
    ],
)
def test_supported_answers_pass(answer, evidence):
    assert verify(answer, evidence).issues == []


@pytest.mark.parametrize(
    ("answer", "issue"),
    [
        ("He interned at Google, where he built SquadSync [1].", "Google"),
        ("Rithwik worked at a large bank before SquadSync [1].", "worked at"),
        ("SquadSync runs on Django and Kafka [2].", "Django"),
        ("It cut missed matches by 45% [1].", "45%"),
        ("Try it at https://squadsync.example.com [3].", "unknown link"),
        ("Mail him at someone@example.com [3].", "unknown link"),
        ("He is a certified engineer [1].", "certified"),
        ("He has a CGPA of 9.2 [1].", "9.2"),
        ("SquadSync alerts players [9].", "don't exist"),
        ("SquadSync alerts players.", "no citation"),
        ("He is a Senior Software Engineer [1].", "Senior"),
        ("He graduated last year [1].", "graduated"),
    ],
)
def test_invented_facts_are_caught(answer, issue, evidence):
    result = verify(answer, evidence)
    assert not result.passed and any(issue in i for i in result.issues), result.issues

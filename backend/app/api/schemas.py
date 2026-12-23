from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints
from pydantic.alias_generators import to_camel

from app.interview.service import Feedback

SessionId = Annotated[str, StringConstraints(pattern=r"^[0-9a-f-]{36}$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class Api(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Request(Api):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class ChatRequest(Request):
    message: Annotated[Text, StringConstraints(max_length=600)]
    session_id: SessionId | None = None
    request_id: SessionId | None = None


class ChatMessage(Api):
    role: Literal["user", "assistant"]
    content: str
    meta: dict[str, Any]


class ChatSession(Api):
    id: str
    messages: list[ChatMessage]


class InterviewStart(Request):
    topic_id: Annotated[str, StringConstraints(max_length=40)]
    question_id: Annotated[str, StringConstraints(max_length=40)] | None = None


class Question(Api):
    id: str
    level: str
    question: str


class InterviewState(Api):
    session_id: str
    topic: str
    number: int
    total: int
    question: Question


class InterviewAnswer(Request):
    session_id: SessionId
    question_id: Annotated[str, StringConstraints(max_length=40)]
    answer: Annotated[Text, StringConstraints(max_length=3000)]


class AnswerFeedback(Api):
    covered: list[str]
    missed: list[str]
    comment: str
    model_answer: str
    method: str

    @classmethod
    def of(cls, f: Feedback) -> "AnswerFeedback":
        return cls(**f.model_dump())


class InterviewResult(Api):
    feedback: AnswerFeedback
    next_question: Question | None
    number: int
    total: int
    covered_total: int
    points_total: int

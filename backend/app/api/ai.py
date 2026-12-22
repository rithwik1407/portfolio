import json
import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse

from app.api import schemas as s
from app.core.ratelimit import limit_ai, limit_reads
from app.db.models import ChatSessionRow, InterviewSessionRow, now
from app.interview.service import choose_questions, judge
from app.portfolio.schema import InterviewQuestion, InterviewTopic

log = logging.getLogger("bitfolio.api")
router = APIRouter(prefix="/api/ai", tags=["assistant"])


@router.post("/chat", dependencies=[Depends(limit_ai)])
async def chat(body: s.ChatRequest, request: Request) -> StreamingResponse:
    """Server-sent events: session, step (repeated), token (repeated), final. `error` if all else fails."""

    async def events():
        try:
            async for name, data in request.app.state.assistant.ask(body.message, body.session_id):
                yield f"event: {name}\ndata: {json.dumps(data)}\n\n"
        except Exception:
            log.exception("chat stream failed")
            message = "The assistant is unavailable right now. The project pages have the same information."
            yield f"event: error\ndata: {json.dumps({'message': message})}\n\n"

    return StreamingResponse(
        events(), media_type="text/event-stream", headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"}
    )


@router.get("/sessions/{session_id}", dependencies=[Depends(limit_reads)])
def get_session(session_id: uuid.UUID, request: Request) -> s.ChatSession:
    with request.app.state.sessions() as db:
        session = db.get(ChatSessionRow, str(session_id))
        if not session:
            raise HTTPException(404, "Session not found")
        return s.ChatSession(
            id=session.id,
            messages=[s.ChatMessage(role=m.role, content=m.content, meta=m.meta) for m in session.messages],
        )


# --- interview ----------------------------------------------------------------------------------


def _topic(request: Request, topic_id: str) -> InterviewTopic:
    topic = next((t for t in request.app.state.portfolio.interview if t.id == topic_id), None)
    if not topic:
        raise HTTPException(404, "Topic not found")
    return topic


def _public(q: InterviewQuestion) -> s.Question:
    return s.Question(id=q.id, level=q.level, question=q.question)


@router.post("/interview/start", dependencies=[Depends(limit_ai)])
def start_interview(body: s.InterviewStart, request: Request) -> s.InterviewState:
    topic = _topic(request, body.topic_id)
    questions = choose_questions(topic)
    if body.question_id:
        first = next((q for q in topic.questions if q.id == body.question_id), None)
        if not first:
            raise HTTPException(404, "Question not found")
        questions = [first, *[q for q in questions if q.id != first.id]][: len(questions)]
    with request.app.state.sessions() as db:
        row = InterviewSessionRow(topic_id=topic.id, question_ids=[q.id for q in questions], answers=[])
        db.add(row)
        db.commit()
        return s.InterviewState(
            session_id=row.id, topic=topic.name, number=1, total=len(questions), question=_public(questions[0])
        )


def _load_interview(request: Request, body: s.InterviewAnswer) -> tuple[InterviewSessionRow, InterviewTopic]:
    with request.app.state.sessions() as db:
        row = db.get(InterviewSessionRow, body.session_id)
    if not row:
        raise HTTPException(404, "Interview not found")
    if len(row.answers) >= len(row.question_ids):
        raise HTTPException(409, "This interview is finished")
    if row.question_ids[len(row.answers)] != body.question_id:
        raise HTTPException(409, "That question isn't the current one")
    return row, _topic(request, row.topic_id)


def _save_interview(request: Request, body: s.InterviewAnswer, entry: dict) -> list[dict]:
    """Rechecks the position inside the transaction, so a double click can't record two answers."""
    with request.app.state.sessions() as db:
        row = db.get(InterviewSessionRow, body.session_id, with_for_update=True)
        if (
            not row
            or len(row.answers) >= len(row.question_ids)
            or row.question_ids[len(row.answers)] != body.question_id
        ):
            raise HTTPException(409, "That question was already answered")
        row.answers = [*row.answers, entry]
        row.updated_at = now()
        db.commit()
        return row.answers


@router.post("/interview/answer", dependencies=[Depends(limit_ai)])
async def answer_interview(body: s.InterviewAnswer, request: Request) -> s.InterviewResult:
    row, topic = await run_in_threadpool(_load_interview, request, body)
    by_id = {q.id: q for q in topic.questions}
    feedback = await judge(by_id[body.question_id], body.answer, request.app.state.assistant.metered())
    entry = {
        "questionId": body.question_id,
        "covered": len(feedback.covered),
        "points": len(feedback.covered) + len(feedback.missed),
    }
    answers = await run_in_threadpool(_save_interview, request, body, entry)
    upcoming = row.question_ids[len(answers)] if len(answers) < len(row.question_ids) else None
    return s.InterviewResult(
        feedback=s.AnswerFeedback.of(feedback),
        next_question=_public(by_id[upcoming]) if upcoming else None,
        number=len(answers),
        total=len(row.question_ids),
        covered_total=sum(a["covered"] for a in answers),
        points_total=sum(a["points"] for a in answers),
    )

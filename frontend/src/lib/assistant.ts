import { z } from "zod";
import { apiUrl } from "./api";

// Zod probes for eval() when it starts, which the content security policy blocks and reports.
z.config({ jitless: true });


const source = z.object({ n: z.number(), title: z.string(), url: z.string(), source: z.string() });
const step = z.object({ label: z.string(), agent: z.string(), action: z.string(), detail: z.string(), status: z.enum(["ok", "failed", "skipped"]), ms: z.number() });
const interviewRef = z.object({ topicId: z.string(), questionId: z.string() }).nullish();
const final = z.object({
  sessionId: z.string(), answer: z.string(), sources: z.array(source), agents: z.array(z.string()),
  mode: z.enum(["model", "verified-text"]), partial: z.boolean(), followUps: z.array(z.string()), latencyMs: z.number(), interview: interviewRef,
});
const sessionSchema = z.object({
  id: z.string(),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]), content: z.string(),
    meta: z.object({ sources: z.array(source).default([]), interview: interviewRef }),
  })),
});
const question = z.object({ id: z.string(), level: z.string(), question: z.string() });
const interviewState = z.object({ sessionId: z.string(), topic: z.string(), number: z.number(), total: z.number(), question });
const interviewResult = z.object({
  feedback: z.object({ covered: z.array(z.string()), missed: z.array(z.string()), comment: z.string(), modelAnswer: z.string(), method: z.string() }),
  nextQuestion: question.nullable(), number: z.number(), total: z.number(), coveredTotal: z.number(), pointsTotal: z.number(),
});

export type Source = z.infer<typeof source>;
export type Step = z.infer<typeof step>;
export type Final = z.infer<typeof final>;
export type InterviewState = z.infer<typeof interviewState>;
export type InterviewResult = z.infer<typeof interviewResult>;

export type ChatEvent = { type: "step"; step: Step } | { type: "token"; text: string } | { type: "final"; result: Final };

/** An error whose message is written for the visitor. */
export class AssistantError extends Error {}

/** The connection failed or ended early. The same request can be sent again. */
export class ConnectionLost extends AssistantError {}

const UNREACHABLE = "The assistant can't be reached right now. The project pages have the same information.";

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, { ...init, headers: init.body ? { "Content-Type": "application/json" } : undefined });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ConnectionLost(UNREACHABLE);
  }
  if (response.ok) return response;
  if (response.status === 429) {
    const seconds = Number(response.headers.get("Retry-After")) || 60;
    throw new AssistantError(`That's a lot of questions at once. Try again in ${seconds > 90 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`}.`);
  }
  if (response.status === 404) throw new AssistantError("That session has expired. Start a new one.");
  if (response.status === 422) throw new AssistantError("That message can't be sent. Keep it under 600 characters.");
  throw new ConnectionLost(UNREACHABLE); // 502 to 504 while the server starts
}

/** Splits a server-sent event stream into named events. Chunks may end anywhere, even inside a character. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<{ name: string; data: unknown }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") throw error;
        throw new ConnectionLost(UNREACHABLE);
      });
      buffer += decoder.decode(value, { stream: !done });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const name = /^event: (.+)$/m.exec(block)?.[1];
        const data = /^data: (.+)$/m.exec(block)?.[1];
        if (name && data) yield { name, data: JSON.parse(data) };
      }
      if (done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

export async function* ask(
  { requestId, text, session }: { requestId: string; text: string; session: string | null },
  signal: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const response = await request("/api/ai/chat", { method: "POST", signal, body: JSON.stringify({ message: text, requestId, ...(session && { sessionId: session }) }) });
  if (!response.body) throw new AssistantError(UNREACHABLE);
  let finished = false;
  for await (const { name, data } of readEvents(response.body)) {
    if (name === "step") yield { type: "step", step: step.parse(data) };
    else if (name === "token") yield { type: "token", text: z.object({ text: z.string() }).parse(data).text };
    else if (name === "final") {
      finished = true;
      yield { type: "final", result: final.parse(data) };
    } else if (name === "error") throw new AssistantError(z.object({ message: z.string() }).parse(data).message);
  }
  if (!finished) throw new ConnectionLost("The answer was cut off. Ask again.");
}

export const loadSession = async (id: string) => sessionSchema.parse(await (await request(`/api/ai/sessions/${id}`)).json());
export const startInterview = async (topicId: string, questionId?: string) =>
  interviewState.parse(await (await request("/api/ai/interview/start", { method: "POST", body: JSON.stringify({ topicId, ...(questionId && { questionId }) }) })).json());
export const answerInterview = async (sessionId: string, questionId: string, answer: string) =>
  interviewResult.parse(await (await request("/api/ai/interview/answer", { method: "POST", body: JSON.stringify({ sessionId, questionId, answer }) })).json());

export const messageOf = (error: unknown) => (error instanceof AssistantError ? error.message : "Something went wrong. Try again.");

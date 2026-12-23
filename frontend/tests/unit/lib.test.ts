import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMessage, validate } from "@/components/contact/contact";
import { sceneDpr, shouldRender3D, type Environment } from "@/components/hero/capability";
import { ask, AssistantError, ConnectionLost, readEvents, type ChatEvent } from "@/lib/assistant";

const able: Environment = { reducedMotion: false, saveData: false, memory: 8, cores: 8, webgl: true, override: null };

describe("shouldRender3D", () => {
  it.each<[string, Partial<Environment>, boolean]>([
    ["a capable device", {}, true],
    ["reduced motion", { reducedMotion: true }, false],
    ["data saver", { saveData: true }, false],
    ["little memory", { memory: 2 }, false],
    ["two cores", { cores: 2 }, false],
    ["no fast WebGL", { webgl: false }, false],
    ["unknown memory", { memory: undefined }, true],
    ["forced on", { cores: 2, webgl: false, override: "on" }, true],
    ["forced on with reduced motion", { reducedMotion: true, override: "on" }, false],
  ])("%s", (_, change, expected) => expect(shouldRender3D({ ...able, ...change })).toBe(expected));
});

describe("contact form", () => {
  it("explains each missing field", () => {
    expect(Object.keys(validate({ name: " ", email: "x@y", message: "hi" }))).toEqual(["name", "email", "message"]);
    expect(validate({ name: "Asha", email: "asha@company.com", message: "We have an opening." })).toEqual({});
  });
  it("can't inject extra email headers", () => {
    const { href } = buildMessage("me@example.com", { name: "A\nBcc: x@y.z&cc=q", email: "a@b.co", message: "Hello & welcome" });
    const url = new URL(href);
    expect([...url.searchParams.keys()]).toEqual(["subject", "body"]);
    expect(url.searchParams.get("subject")).not.toContain("\n");
  });
});

const encode = (text: string, size: number) => {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  });
};
const collect = async (stream: AsyncGenerator<ChatEvent>) => {
  const out: ChatEvent[] = [];
  for await (const e of stream) out.push(e);
  return out;
};
const signal = new AbortController().signal;
const request = { requestId: "r", text: "q", session: null };

describe("assistant client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads events split at any byte, including inside a character", async () => {
    const names: unknown[] = [];
    for await (const e of readEvents(encode('event: token\ndata: {"text":"résumé"}\n\nevent: x\ndata: 1\n\n', 1))) names.push(e.data);
    expect(names).toEqual([{ text: "résumé" }, 1]);
  });

  it("reports a stream that ends early", async () => {
    vi.stubGlobal("fetch", async () => new Response(encode('event: token\ndata: {"text":"Hi"}\n\n', 9)));
    await expect(collect(ask(request, signal))).rejects.toThrow("cut off");
  });

  it("turns failures into messages for the visitor", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 429, headers: { "Retry-After": "20" } }));
    await expect(collect(ask(request, signal))).rejects.toThrow("20 seconds");
    vi.stubGlobal("fetch", async () => { throw new TypeError("network"); });
    await expect(collect(ask(request, signal))).rejects.toBeInstanceOf(ConnectionLost);
    vi.stubGlobal("fetch", async () => new Response("", { status: 422 }));
    const refused = await collect(ask(request, signal)).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(AssistantError);
    expect(refused, "a refused question must not be retried").not.toBeInstanceOf(ConnectionLost);
  });
});

describe("3D sharpness", () => {
  it("uses the full resolution of phone and laptop screens", () => {
    expect([sceneDpr(3, 3), sceneDpr(2, 3), sceneDpr(1, 3), sceneDpr(4, 3)]).toEqual([3, 2, 1.5, 3]);
  });
});

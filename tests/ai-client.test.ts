import assert from "node:assert/strict";
import { test } from "node:test";
import { AiAccessError, postAi } from "../app/lib/aiClient";
import { validateLabel } from "../app/lib/aiResponse";

test("AI client distinguishes access rejection, invalid content, and network errors", async (context) => {
  const storage = new Map([["ai-access-password", "sample"]]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key),
      removeItem: (key: string) => storage.delete(key),
    },
  });

  const request = () => postAi("/api/ai/parse-label", {}, "Unreadable label.", validateLabel);
  const mock = context.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Mock network failure");
  });
  await assert.rejects(request(), /Network error/);
  mock.mock.mockImplementationOnce(async () => Response.json({ calories: 10 }));
  await assert.rejects(request(), /Unreadable label/);
  mock.mock.mockImplementationOnce(async () => Response.json({ error: "Service timed out." }, { status: 504 }));
  await assert.rejects(request(), /Service timed out/);
  mock.mock.mockImplementationOnce(async () => Response.json({ code: "AI_ACCESS_DENIED" }, { status: 401 }));
  await assert.rejects(request(), (error) => error instanceof AiAccessError && error.wrongPassword);
  await assert.rejects(request(), (error) => error instanceof AiAccessError && !error.wrongPassword);
  assert.equal(mock.mock.callCount(), 4);
});

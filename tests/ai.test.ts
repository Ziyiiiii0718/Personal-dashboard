import assert from "node:assert/strict";
import { test } from "node:test";
import { parseJsonResponse, validateLabel, validateMeal } from "../app/lib/aiResponse";

const item = { name: " Sample toast ", quantity: " 1 slice ", calories: 82.3, protein: 3.14, carbs: 0, fat: 1, matchedFoodId: "toast" };

test("parses JSON fences, trims fields, checks matches, and recomputes totals", () => {
  const raw = JSON.stringify({ items: [item], totals: { calories: 999 } });
  const result = validateMeal(parseJsonResponse("  ```json\n" + raw + "\n``` "), ["toast"]);
  assert.deepEqual(result.totals, { calories: 82, protein: 3.1, carbs: 0, fat: 1 });
  assert.equal(result.items[0].name, "Sample toast");
  assert.equal(result.items[0].quantity, "1 slice");
  assert.equal(result.items[0].matchedFoodId, "toast");
  assert.equal(validateMeal({ items: [item] }).items[0].matchedFoodId, undefined);
  assert.deepEqual(validateMeal({ items: [] }).items, []);
});

test("rejects incomplete and malformed meal estimates", () => {
  assert.throws(() => parseJsonResponse("invalid JSON"));
  for (const input of [null, {}, { items: {} }, { items: [null] }, ...[
    { name: " " }, { calories: undefined }, { protein: "2" }, { fat: -1 },
    { carbs: Infinity }, { note: {} }, { matchedFoodId: 2 },
  ].map((patch) => ({ items: [{ ...item, ...patch }] }))]) {
    assert.throws(() => validateMeal(input));
  }
});

test("keeps absent label values blank and preserves real zeros", () => {
  const label = validateLabel({ basis: " per 30 g ", calories: 0, protein: null });
  assert.equal(label.name, "");
  assert.equal(label.basis, "per 30 g");
  assert.equal(label.calories, 0);
  assert.equal(label.protein, undefined);
});

test("rejects unreadable label results, malformed values, and missing serving basis", () => {
  for (const input of [[], { protein: 2 }, { basis: " ", fat: 2 },
    { basis: "per 30 g", calories: null }, { basis: "per 30 g", calories: 42, fat: "3" },
    { basis: "per 30 g", protein: -2 }]) {
    assert.throws(() => validateLabel(input));
  }
});

test("provider wrapper rejects truncated responses and suppresses upstream error details", async (context) => {
  const { callClaude, AnthropicError } = await import("../app/lib/anthropic");
  const originalKey = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "synthetic-test-key";
  context.after(() => {
    if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalKey;
  });
  const request = () => callClaude({ system: "Test", content: [{ type: "text", text: "Sample meal" }] });
  const mock = context.mock.method(globalThis, "fetch", async () => new Response("synthetic upstream detail", { status: 401 }));
  await assert.rejects(request(), (error) => error instanceof AnthropicError &&
    error.status === 502 && !error.message.includes("upstream detail"));
  mock.mock.mockImplementationOnce(async () => Response.json({
    stop_reason: "max_tokens",
    content: [{ type: "text", text: JSON.stringify({ items: [item] }) }],
  }));
  await assert.rejects(request(), /incomplete response/);
  mock.mock.mockImplementationOnce(async () => Response.json({ content: [{ type: "text", text: "{}" }] }));
  assert.equal(await request(), "{}");
});

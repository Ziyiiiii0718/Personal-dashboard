import { NextResponse } from "next/server";
import {
  AnthropicError,
  callClaude,
} from "../../../lib/anthropic";
import { guardAiRequest } from "../../../lib/aiGuard";

import { objectValue, parseJsonResponse, validateMeal } from "../../../lib/aiResponse";

export const runtime = "nodejs";

const SYSTEM = `You are a nutrition assistant that converts a free-text meal description into structured items with estimated nutrition.

You are given:
- A meal description (may be in Chinese or English, possibly transcribed from speech).
- A "food library": foods the user previously logged with exact nutrition facts. PREFER these numbers when an item matches; set "matchedFoodId" to that food's id and scale to the eaten quantity.
- The user's cooking habits (typical portions, how much oil they use, etc.). Use them to adjust estimates.

Rules:
- Estimate calories (kcal) and macros (protein, carbs, fat) in grams for EACH item.
- Round numbers sensibly (calories to nearest 5, macros to nearest 0.5).
- If you must guess (no library match), still give a best estimate and note the assumption in "note".
- Keep item names short and in the same language as the description.

Respond with ONLY a JSON object, no markdown, no commentary, in exactly this shape:
{
  "items": [
    { "name": string, "quantity": string, "calories": number, "protein": number, "carbs": number, "fat": number, "matchedFoodId": string|null, "note": string|null }
  ],
  "summary": string
}`;

export async function POST(req: Request) {
  const denied = guardAiRequest(req);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = objectValue(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const description = (typeof body.description === "string" ? body.description.trim() : "");
  if (!description) {
    return NextResponse.json(
      { error: "description is required." },
      { status: 400 }
    );
  }

  const library = Array.isArray(body.foodLibrary)
    ? body.foodLibrary.filter((food) =>
      food && typeof food === "object" &&
      typeof food.id === "string" && typeof food.name === "string" &&
      typeof food.basis === "string" &&
      (food.note == null || typeof food.note === "string") &&
      [food.calories, food.protein, food.carbs, food.fat].every((value) =>
        value == null || (typeof value === "number" && Number.isFinite(value) && value >= 0)
      )
    )
    : [];
  const libraryText =
    library.length > 0
      ? library
          .map(
            (f) =>
              `- id=${f.id} | ${f.name} | ${f.basis} | ` +
              `cal=${f.calories ?? "?"} protein=${f.protein ?? "?"}g ` +
              `carbs=${f.carbs ?? "?"}g fat=${f.fat ?? "?"}g` +
              (f.note ? ` | note: ${f.note}` : "")
          )
          .join("\n")
      : "(empty)";

  const habits = (typeof body.habits === "string" ? body.habits.trim() : "") || "(none provided)";
  const mealType = (typeof body.mealType === "string" ? body.mealType.trim() : "") || "(unspecified)";

  const userText = [
    `Meal type: ${mealType}`,
    `Meal description: ${description}`,
    "",
    "Food library:",
    libraryText,
    "",
    "Cooking habits:",
    habits,
  ].join("\n");

  try {
    const raw = await callClaude({
      system: SYSTEM,
      content: [{ type: "text", text: userText }],
      maxTokens: 1500,
    });

    return NextResponse.json(validateMeal(parseJsonResponse(raw), library.map((food) => food.id)));
  } catch (err) {
    if (err instanceof AnthropicError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Could not read a complete meal estimate. Try rephrasing, or enter the meal manually." },
      { status: 502 }
    );
  }
}

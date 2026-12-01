import type { FoodItem, ParsedMealItem, ParsedMealResult } from "../diet/types";

export function objectValue(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an object.");
  }
  return value as Record<string, unknown>;
}

export function parseJsonResponse(text: string): unknown {
  return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
}

function textField(value: unknown, required = false): string | undefined {
  if (value == null && !required) return undefined;
  if (typeof value !== "string" || (required && !value.trim())) {
    throw new Error("Invalid text field.");
  }
  return value.trim() || undefined;
}

function nutritionField(value: unknown, required: boolean) {
  if (value == null && !required) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1_000_000) {
    throw new Error("Invalid nutrition value.");
  }
  return value;
}

function nutrition(value: Record<string, unknown>, required: boolean) {
  return {
    calories: nutritionField(value.calories, required),
    protein: nutritionField(value.protein, required),
    carbs: nutritionField(value.carbs, required),
    fat: nutritionField(value.fat, required),
  };
}

export function mealTotals(items: ParsedMealItem[]) {
  const totals = items.reduce((acc, item) => ({
    calories: acc.calories + (item.calories ?? 0),
    protein: acc.protein + (item.protein ?? 0),
    carbs: acc.carbs + (item.carbs ?? 0),
    fat: acc.fat + (item.fat ?? 0),
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
  return {
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein * 10) / 10,
    carbs: Math.round(totals.carbs * 10) / 10,
    fat: Math.round(totals.fat * 10) / 10,
  };
}

export function validateMeal(value: unknown, foodIds: readonly string[] = []): ParsedMealResult {
  const result = objectValue(value);
  if (!Array.isArray(result.items) || result.items.length > 100) {
    throw new Error("Invalid meal items.");
  }
  const items = result.items.map((value): ParsedMealItem => {
    const item = objectValue(value);
    const matchedFoodId = textField(item.matchedFoodId);
    return {
      name: textField(item.name, true)!,
      quantity: textField(item.quantity),
      ...nutrition(item, true),
      matchedFoodId: matchedFoodId && foodIds.includes(matchedFoodId) ? matchedFoodId : undefined,
      note: textField(item.note),
    };
  });
  return { items, totals: mealTotals(items), summary: textField(result.summary) };
}

export type LabelResult = Omit<FoodItem, "id" | "createdAt">;

export function validateLabel(value: unknown): LabelResult {
  const result = objectValue(value);
  const values = nutrition(result, false);
  if (Object.values(values).every((value) => value === undefined)) {
    throw new Error("No readable nutrition values.");
  }
  return {
    name: textField(result.name) ?? "",
    basis: textField(result.basis, true)!,
    ...values,
    note: textField(result.note),
  };
}

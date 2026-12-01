"use client";

import Link from "next/link";
import { Card, PageLayout } from "../../components/ui";
import { validateLabel } from "../../lib/aiResponse";
import { AiMealLogger } from "../AiMealLogger";

const label = validateLabel({ name: "Sample oat drink", basis: "per 250 mL", calories: 120, protein: 3, carbs: 17, fat: 4 });

export default function AiExamplePage() {
  return (
    <PageLayout title="AI logging example">
      <p className="text-muted">This walkthrough uses preset sample input and output. It runs locally without an AI password or API request.</p>
      <AiMealLogger sample />
      <Card header={<h2 className="font-semibold text-heading">Nutrition label example</h2>}>
        <p className="text-sm">Sample label text: Oat drink, per 250 mL · 120 kcal · 3 g protein · 17 g carbs · 4 g fat</p>
        <details className="mt-3">
          <summary className="cursor-pointer font-medium">Show sample output</summary>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <dt>Product name</dt><dd>{label.name}</dd>
            <dt>Serving basis</dt><dd>{label.basis}</dd>
            <dt>Calories</dt><dd>{label.calories} kcal</dd>
            <dt>Protein</dt><dd>{label.protein} g</dd>
            <dt>Carbohydrates</dt><dd>{label.carbs} g</dd>
            <dt>Fat</dt><dd>{label.fat} g</dd>
          </dl>
        </details>
      </Card>
      <Link className="underline" href="/diet">Back to Diet</Link>
    </PageLayout>
  );
}

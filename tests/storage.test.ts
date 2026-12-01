import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { loadDeadlines, saveDeadlines } from "../app/calendar/storage";
import { loadEntries as loadWorkouts, saveEntries as saveWorkouts } from "../app/fitness/storage";
import { exportBackup, getStoredCipher, importBackup, loadEntries, saveEntries, setPassword } from "../app/diary/storage";
import { loadTodos, saveTodos } from "../app/todo/storage";
import type { DiaryEntry } from "../app/diary/types";
import { weeklyInsights } from "../app/insights/weekly";

let values: Map<string, string>;
let writeFailureKey: string | undefined;
function mountBrowser(storage = new Map<string, string>()) {
  values = storage;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (key === writeFailureKey) throw new Error("Storage full");
        values.set(key, value);
      },
      removeItem: (key: string) => values.delete(key),
    } },
  });
}
beforeEach(() => {
  writeFailureKey = undefined;
  mountBrowser();
});

test("existing storage keys survive a new browser context with the same persisted values", () => {
  const date = "2026-11-30";
  saveTodos([{ id: "todo", text: "Sample task", done: false, source: "manual", createdAt: date }]);
  saveDeadlines([{ id: "deadline", title: "Sample appointment", type: "ddl", date }]);
  saveWorkouts([{ id: "workout", title: "Sample walk", category: "walk", dateISO: date, createdAt: date }]);
  mountBrowser(new Map(values));
  assert.deepEqual([...values.keys()].sort(), ["pld_deadlines_v1", "pld_todos_v1", "pld_workout_entries_v1"]);
  const result = weeklyInsights(date, loadTodos(), loadDeadlines(), loadWorkouts());
  assert.equal(result.open, 1);
  assert.equal(result.upcoming.length, 1);
  assert.equal(result.current.sessions, 1);
  values.set("pld_todos_v1", "broken JSON");
  assert.deepEqual(loadTodos(), []);
  assert.equal(values.get("pld_todos_v1"), "broken JSON");
});

const entry: DiaryEntry = { id: "sample", content: "Synthetic diary entry", dateISO: "2026-11-30",
  createdAt: "2026-11-30T00:00:00Z", updatedAt: "2026-11-30T00:00:00Z" };

test("restores the existing salt/cipher export into an empty browser and requires its password", async () => {
  await saveEntries("sample-password", [entry]);
  const backup = exportBackup();
  assert.deepEqual(Object.keys(JSON.parse(backup)).sort(), ["cipher", "salt"]);
  assert.ok(!backup.includes(entry.content));
  mountBrowser();
  assert.equal((await importBackup(backup, "sample-password")).success, true);
  mountBrowser(new Map(values));
  await assert.rejects(loadEntries("wrong-password"));
  assert.deepEqual(await loadEntries("sample-password"), [entry]);
});

test("invalid imports and quota failures preserve the current vault", async () => {
  await saveEntries("backup-password", [entry]);
  const backup = exportBackup();
  mountBrowser();
  await saveEntries("local-password", []);
  const current = exportBackup();
  const file = JSON.parse(backup);
  const damaged = JSON.stringify({ ...file, cipher: (file.cipher[0] === "A" ? "B" : "A") + file.cipher.slice(1) });
  for (const [input, password] of [["{}", ""], [backup, "wrong"], [damaged, "backup-password"]]) {
    assert.equal((await importBackup(input, password)).success, false);
    assert.equal(exportBackup(), current);
  }
  assert.equal((await setPassword("replacement")).success, false);
  writeFailureKey = "pld_diary_cipher_v1";
  assert.equal((await importBackup(backup, "backup-password")).success, false);
  assert.equal(exportBackup(), current);
  assert.deepEqual(await loadEntries("local-password"), []);
});

test("a stale diary editor cannot overwrite a restored backup", async () => {
  await saveEntries("original", []);
  const initial = getStoredCipher();
  const original = new Map(values);
  mountBrowser();
  await saveEntries("restored", [entry]);
  const backup = exportBackup();
  mountBrowser(original);
  assert.equal((await importBackup(backup, "restored")).success, true);
  await assert.rejects(saveEntries("original", [], initial), /changed/);
  assert.deepEqual(await loadEntries("restored"), [entry]);
});

test("concurrent diary writes based on the same vault preserve the first committed version", async () => {
  await saveEntries("sample-password", []);
  const initial = getStoredCipher();
  const results = await Promise.allSettled([
    saveEntries("sample-password", [entry], initial),
    saveEntries("sample-password", [{ ...entry, content: "Second synthetic write" }], initial),
  ]);
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1);
  assert.equal(results.filter(({ status }) => status === "rejected").length, 1);
  const expected = results[0].status === "fulfilled" ? entry.content : "Second synthetic write";
  assert.equal((await loadEntries("sample-password"))[0].content, expected);
});

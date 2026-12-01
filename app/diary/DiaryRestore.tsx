"use client";

import { useState } from "react";
import { Button, Card, Input } from "../components/ui";
import { importBackup } from "./storage";

export function DiaryRestore({ onRestored }: { onRestored: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) {
    return <Button variant="secondary" onClick={() => setOpen(true)}>Import backup</Button>;
  }

  return (
    <Card header={<h2 className="font-semibold text-heading">Import diary backup</h2>}>
      <p className="mb-4 text-sm text-muted">
        Restoring replaces the diary in this browser. Export a copy first if you want to keep it.
        Use the password that was active when the backup was exported.
      </p>
      <form className="space-y-3" onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const fields = new FormData(event.currentTarget);
        const file = fields.get("backup");
        if (!(file instanceof File) || !file.size) {
          setError("Choose a non-empty diary backup file.");
          return;
        }
        setBusy(true);
        setError("");
        try {
          const result = await importBackup(await file.text(), String(fields.get("password")));
          if (!result.success) {
            setError(result.error ?? "Restore failed.");
            return;
          }
          setOpen(false);
          onRestored();
        } catch {
          setError("Could not read the backup file.");
        } finally {
          setBusy(false);
        }
      }}>
        <label className="block text-sm">
          Diary backup file
          <input className="mt-1 block w-full text-sm" name="backup" type="file" accept=".json,application/json" required disabled={busy} />
        </label>
        <label className="block text-sm">
          Backup password
          <Input name="password" type="password" autoComplete="current-password" required disabled={busy} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify and replace diary"}</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => {
            setOpen(false);
            setError("");
          }}>Cancel</Button>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </form>
    </Card>
  );
}

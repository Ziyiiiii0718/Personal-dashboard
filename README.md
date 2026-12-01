# Personal Dashboard

A responsive, browser-local planner for tasks, deadlines, meals, workouts, weight trends, goals, and an encrypted diary. The dashboard brings daily priorities together, and Weekly Insights summarizes the task and workout records already in the browser.

[Open the live dashboard](https://personal-dashboard-two-ochre.vercel.app/)

The live site reflects the most recent deployment. The features below describe this checkout.

## Try it

1. Open **Weekly Insights** from the planner menu. Add a task in **Todo**, a deadline dated this week in **Calendar**, and a session in **Fitness**, then return to see the summaries. Workout durations are optional.
2. Open **Diet → Try the sample AI logging flow** (or visit `/diet/example`). Choose **Show sample output** in the meal example and edit a nutrition field to see the totals recalculate. The label example displays a sample label and its structured fields. Both examples use synthetic fixtures and run without credentials or paid requests. Example edits are temporary.
3. For live AI, describe or dictate a meal in **Diet**, or choose **Scan nutrition label** in the food library. Review and edit the results before saving. Keyboard entry and manual meal and food-library forms are available alongside the AI tools.

### Reading Weekly Insights

- The week runs Monday through Sunday in the device's time zone. Task counts show current status across saved Todo records. Todo stores a completion flag but has no completion timestamp.
- Upcoming deadlines come from Calendar and cover today through Sunday. Workout counts exclude Rest and dates after today. Duration shows the sum of recorded positive durations and how many sessions contributed.
- The comparison uses the same elapsed weekdays in both weeks and appears when both periods have workout logs. Unlogged activity is unknown. Weight already has its own trend chart and goal line, and Diet has daily totals.

## Stack and data flow

| Area | Implementation |
| --- | --- |
| Interface | Next.js App Router, React, TypeScript, Tailwind CSS, and Chart.js for weight trends |
| Planner records | Todo, Calendar, Fitness, Weight, Diet, food library, cooking habits, and Goals use versioned `localStorage` keys scoped to the browser origin. Calendar also creates upcoming deadline tasks in Todo. |
| Weekly Insights | A pure TypeScript calculation reads the existing Todo, Calendar, and Fitness records through their browser storage adapters. |
| Live AI | The browser sends meal text, meal type, food-library context, and cooking habits, or a compressed label image, to a protected Next.js route. The route calls Anthropic and validates the response. The browser validates before filling the editable draft. |
| Voice and photos | Dictation depends on the browser's speech recognition support and may use the browser vendor's service. The browser converts supported HEIC files and compresses images before upload. |
| Diary | Web Crypto derives a key from the diary password with PBKDF2-SHA-256 (100,000 iterations, random salt). AES-GCM-256 encrypts the entries with a random IV. |

### Local storage and diary backups

The core planner works without an account. Records are tied to this browser profile and site origin. Clearing site data, switching browsers, or moving to a different URL can make the records unavailable. App-wide export and cloud sync are outside the current backup coverage.

Diary encryption covers entry contents, titles, and dates at rest. The salt, encrypted payload, lock state, and last-updated metadata live in browser storage. The unlocked page holds decrypted entries and a password in memory during the session. Encryption does not protect an unlocked diary or a browser compromised by malicious code.

Use **Diary → Export backup** after unlocking. The JSON contains the existing `salt` and `cipher` fields. Keep the diary password from the time of export, as it is needed to verify and unlock that file. The backup contains diary entries only. To restore in this or another browser, choose **Import backup**, select the file, enter its password, and choose **Verify and replace diary**. This replaces the entire destination diary after testing decryption and validating entry structure. Export your destination diary first if you need a copy. Browser storage is still the source of truth, so keep a separate copy of any backup you rely on.

## Run and test locally

Use Node.js 24 (the CI version) and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. To run the same checks as GitHub Actions:

```bash
npm run lint
npm run typecheck
npm test
npm run build -- --webpack
```

Start a built app with `npm run start`. The checks above use Webpack in CI and in restricted local environments. The default `npm run build` uses Turbopack, which needs an internal CSS worker port.

Tests use synthetic data and Node's built-in test runner. They cover week boundaries, partial-week comparisons, incomplete workout durations, existing storage keys, encrypted diary export and restore, stale or failed restores, AI JSON parsing and nutrition validation, and client handling of network and credential errors. CI runs lint, type checks, tests, and the production build without credentials.

### Enable live AI locally

```bash
cp .env.local.example .env.local
```

Set `ANTHROPIC_API_KEY` and `AI_ACCESS_PASSWORD` in `.env.local`. The API key stays on the server. Visitors supply the shared access password, which is remembered in their browser's local storage until cleared or rejected. The diary uses a separate password. For Vercel, configure both variables in project environment settings.

The route guard tracks up to 20 authorized requests per minute and 10 failed password attempts per 15 minutes per observed IP. Counters live in memory per running instance or process. Restarts, instance changes, or eviction of tracked windows can reset them. They do not enforce a global serverless quota.

Meal results are estimates, and label extraction depends on image clarity and legible serving units. Unreadable label values stay blank. Verify the serving basis and values before saving. The test suite uses synthetic data and does not evaluate live inference accuracy or browser-vendor speech recognition.

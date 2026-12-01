const paths = {
  flower: "M12 8C7 1 3 8 8 12c-7 5 0 9 4 4 5 7 10 0 4-4 7-5 0-10-4-4Z M12 11v2m-1-1h2",
  home: "m3 10 9-7 9 7v10H3z M9 20v-7h6v7",
  todo: "M9 5h11M9 12h11M9 19h11M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5m8-5v5",
  diet: "M5 3v5a3 3 0 0 0 6 0V3M8 3v18M18 3c-3 2-4 6-4 10h4m0-10v18",
  fitness: "M3 9v6m4-9v12m0-6h10m0-6v12m4-9v6",
  weight: "M4 5h16v15H4zM8 9a4 4 0 0 1 8 0l-4 3z",
  goals: "M20 11a8 8 0 1 1-7-7M16 12a4 4 0 1 1-4-4m0 4 8-8m-4 0h4v4",
  recipes: "M5 4h14v16H5zM8 4v16m3-11h5m-5 4h5",
  diary: "M5 4h14v16H5zM8 4v16m3-11h5m-5 4h3",
  settings: "M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

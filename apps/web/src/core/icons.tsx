// Small line icons drawn for this project.
const PATHS={
  map:"M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  door:"M6 21V4h12v17M3 21h18M14.5 12.5h.01",
  eye:"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  hide:"M4 4l16 16M6.5 7C3.7 9 2 12 2 12s4 7 10 7c1.8 0 3.4-.6 4.7-1.4M10 5.2c.6-.1 1.3-.2 2-.2 6 0 10 7 10 7s-.8 1.400-2.200 3",
  auto:"M20 12a8 8 0 1 1-2.400-5.700M20 3v5h-5",
  pin:"M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  pinAdd:"M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 7v6M9 10h6",
  album:"M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01",
  sheet:"M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
  bag:"M6 8h12l1 13H5zM9 8V6a3 3 0 0 1 6 0v2",
  book:"M5 4h13v17H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11M9 8h5",
  person:"M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-5 4-7 8-7s7 2 8 7",
  wand:"M4 20l11-11M14 4v3M20 10h-3M19 5l-2 2M9 5v2M8 6h2",
  compendium:"M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14",
  web:"M6 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM18 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM14 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8.500 6.300l7-.6M7.500 8.700l5.300 7.600M17 8l-2.300 8",
  die:"M12 2l9 5v10l-9 5-9-5V7zM12 7l5 9H7zM3 7l9 0 9 0",
  download:"M12 3v12M7 10l5 5 5-5M4 20h16",
  upload:"M12 16V4M7 9l5-5 5 5M4 20h16",
} as const;
export type IconName=keyof typeof PATHS;
export const Icon=({name}:{name:IconName})=><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]}/></svg>;

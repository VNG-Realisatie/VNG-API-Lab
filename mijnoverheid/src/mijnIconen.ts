/// <reference types="vite/client" />
// De vormen komen uit brand/iconen/vorm en zijn in currentColor, zodat ze het gekozen thema volgen.
const bestanden = import.meta.glob<string>('../../brand/iconen/vorm/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** SVG-broncode per servicenaam, bijvoorbeeld `mijntaken`. */
export const mijnIconen: Record<string, string> = Object.fromEntries(
  Object.entries(bestanden).map(([pad, svg]) => [pad.replace(/^.*\/|\.svg$/g, ''), svg]),
);

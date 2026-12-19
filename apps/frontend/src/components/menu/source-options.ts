import {
  bracketSizes,
  decadeSchema,
  genreSchema,
  type Genre,
} from "@songbattle/contracts";

const genreLabels: Record<Genre, string> = {
  pop: "Pop",
  rock: "Rock",
  indie: "Indie",
  "hip-hop": "Hip-hop",
  "r-n-b": "R&B",
  alternative: "Alternative",
  dance: "Dance",
  metal: "Metal",
  german: "German",
};

export const sizeOptions = bracketSizes.map((size) => ({
  value: size,
  label: String(size),
}));

export const decadeOptions = [
  { value: "", label: "Any decade" },
  ...[...decadeSchema.options]
    .reverse()
    .map((decade) => ({ value: decade, label: decade })),
];

export const genreOptions = [
  { value: "", label: "Any genre" },
  ...genreSchema.options.map((genre) => ({
    value: genre,
    label: genreLabels[genre],
  })),
];

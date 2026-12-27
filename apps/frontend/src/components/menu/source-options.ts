import {
  bracketSizes,
  decadeSchema,
  genreSchema,
  isAvailable,
  type Decade,
  type Genre,
} from "@songbattle/contracts";

const genreLabels: Record<Genre, string> = {
  pop: "Pop",
  "indie-pop": "Indie pop",
  rock: "Rock",
  indie: "Indie",
  alternative: "Alternative",
  punk: "Punk",
  metal: "Metal",
  "hip-hop": "Hip-hop",
  "r-n-b": "R&B",
  soul: "Soul",
  dance: "Dance",
  electronic: "Electronic",
  country: "Country",
  folk: "Folk",
  latin: "Latin",
  reggae: "Reggae",
  jazz: "Jazz",
  blues: "Blues",
  "j-pop": "J-pop",
  german: "German",
  deutschrap: "Deutschrap",
  soundtrack: "Soundtrack",
  christmas: "Christmas",
};

export const sizeOptions = bracketSizes.map((size) => ({
  value: size,
  label: String(size),
}));

/** Decades the chosen genre cannot fill are greyed out, and the reverse. */
export const decadeOptions = (genre: Genre | undefined) => [
  { value: "", label: "Any decade" },
  ...[...decadeSchema.options].reverse().map((decade) => ({
    value: decade,
    label: decade,
    disabled: !isAvailable(genre, decade),
  })),
];

export const genreOptions = (decade: Decade | undefined) => [
  { value: "", label: "Any genre" },
  ...genreSchema.options.map((genre) => ({
    value: genre,
    label: genreLabels[genre],
    disabled: !isAvailable(genre, decade),
  })),
];

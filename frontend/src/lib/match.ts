const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** True when every typed word starts, or sits inside, some word of the text. Accents and case don't matter. */
export function matches(query: string, text: string) {
  const target = plain(text);
  return plain(query).split(/\s+/).filter(Boolean).every((word) => target.includes(word));
}

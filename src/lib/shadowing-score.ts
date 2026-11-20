function normalizeJapanese(text: string): string {
  return Array.from(
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s\p{P}\p{S}]/gu, ""),
  )
    .map((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint >= 0x30a1 && codePoint <= 0x30f6
        ? String.fromCodePoint(codePoint - 0x60)
        : character;
    })
    .join("");
}

export function calculateReproductionScore(
  reference: string,
  transcript: string,
): number {
  const expected = normalizeJapanese(reference);
  const spoken = normalizeJapanese(transcript);
  console.log("再現率チェック", {
  reference,
  transcript,
  expected,
  spoken,
});
  const maxLength = Math.max(expected.length, spoken.length);
  if (maxLength === 0) return 0;

  let previousRow = Array.from({ length: spoken.length + 1 }, (_, index) => index);
  for (let expectedIndex = 1; expectedIndex <= expected.length; expectedIndex += 1) {
    const currentRow = [expectedIndex];
    for (let spokenIndex = 1; spokenIndex <= spoken.length; spokenIndex += 1) {
      const substitutionCost =
        expected[expectedIndex - 1] === spoken[spokenIndex - 1] ? 0 : 1;
      currentRow[spokenIndex] = Math.min(
        currentRow[spokenIndex - 1] + 1,
        previousRow[spokenIndex] + 1,
        previousRow[spokenIndex - 1] + substitutionCost,
      );
    }
    previousRow = currentRow;
  }

  const distance = previousRow[spoken.length];
  return Math.round(Math.max(0, 1 - distance / maxLength) * 100);
}

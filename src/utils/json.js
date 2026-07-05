/**
 * Extrahiert JSON aus LLM-Output, auch wenn das Modell Fließtext
 * oder Markdown-Fences drumherum packt.
 */
export function extractJson(text) {
  // 1. Direkt versuchen
  try {
    return JSON.parse(text);
  } catch {
    /* weiter unten */
  }

  // 2. Markdown-Fences entfernen
  const cleaned = text.replace(/```(?:json)?/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    /* weiter unten */
  }

  // 3. Erstes { oder [ bis letztes } oder ] ausschneiden
  const firstBrace = Math.min(
    ...["{", "["].map((c) => {
      const i = cleaned.indexOf(c);
      return i === -1 ? Infinity : i;
    })
  );
  const lastBrace = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));

  if (firstBrace !== Infinity && lastBrace > firstBrace) {
    const slice = cleaned.slice(firstBrace, lastBrace + 1);
    return JSON.parse(slice); // wirft bewusst, wenn auch das scheitert
  }

  throw new Error(`Kein JSON im Modell-Output gefunden:\n${text.slice(0, 500)}`);
}

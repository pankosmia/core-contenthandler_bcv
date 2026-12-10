import { postJson } from "pankosmia-lib/http";

/**
 * Serializes the ingredient rows to TSV and writes them to the burrito.
 * Pure helper: no React, no snackbar. Returns the http response.
 */
export default async function saveTsvIngredient({
  localPath,
  bookCode,
  ingredient,
  debug,
}) {
  const tsvString = ingredient
    .map((r) =>
      r.map((c) => (typeof c === "string" ? c.replace(/\n/g, "\\n") : c)),
    )
    .map((r) => r.join("\t"))
    .filter((r) => r.trim().length > 0)
    .join("\n");

  return postJson(
    `/api/burrito/ingredient/raw/${localPath}?ipath=${bookCode}.tsv`,
    JSON.stringify({ payload: tsvString }),
    debug,
  );
}

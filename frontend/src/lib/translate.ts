const EN = /\b(the|of|and|to|in|is|was|for|with|his|by|that|which|from|be|are|he|it|this|or|an|not|who|were|their|they|have|had|him|them|into|upon|unto|lesson|summary|panel|prophetic)\b/gi;
const PT = /\b(o|os|de|do|da|dos|das|em|no|na|que|para|com|não|uma|um|ao|pelo|pela|é|são|lição|escola|sabatina|trimestre)\b/gi;

/** English resources (lexicons, Nave, Thompson…) are translated on screen; Portuguese text is left alone. */
export function looksEnglish(text: string): boolean {
  const en = (text.match(EN) ?? []).length;
  const pt = (text.match(PT) ?? []).length;
  return en > 0 && en > pt;
}

// One queue for the page: the translators accept few requests at a time.
let queue: Promise<unknown> = Promise.resolve();

/** Translates line by line, keeping the line breaks and the spaces around each piece. */
export function translatePieces(text: string, translate: (piece: string) => Promise<string>): Promise<string> {
  const run = async () => {
    const out: string[] = [];
    for (const part of text.split(/(\n+)/)) {
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(part);
      if (!m || !/[A-Za-z]{3,}/.test(m[2])) {
        out.push(part);
        continue;
      }
      out.push(m[1] + (await translate(m[2])) + m[3]);
    }
    return out.join('');
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

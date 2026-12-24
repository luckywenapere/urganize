// Reads the JSON out of a CRM model answer (#1697). The gateway does not always
// hold a model to the schema we send, so an answer can come fenced in ``` or
// with a line of chat around it. Pure, no IO.

export function readModelJson(raw: string): unknown {
  const text = raw.trim();
  const tries = [text];
  const start = text.search(/[[{]/);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (start >= 0 && end > start) tries.push(text.slice(start, end + 1));
  for (const candidate of tries) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Try the next one.
    }
  }
  return null;
}

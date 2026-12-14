// Splits a pasted conversation (WhatsApp export, email thread, or plain blocks)
// into messages. No AI: fixed patterns only.
//
// parseThread(text) -> [{ index, author, time, text, start, end }]
// start/end are offsets into the full pasted text and cover only the message body
// (not the "date - Name:" header), so a quote can be checked against one message.
// Messages are numbered 1..n in the order they were written (oldest first).

export const MAX_THREAD_CHARS = 12000;
export const MAX_MESSAGES = 60;

// WhatsApp Android: "12/12/26, 10:15 pm - Name: message"
const WA_ANDROID = /^[‎‏]?(\d{1,2}[/.]\d{1,2}[/.]\d{2,4}),?[\s ]+(\d{1,2}:\d{2}(?::\d{2})?(?:[\s ]?[ap]\.?\s?m\.?)?)[\s ]+[-–][\s ]+(.*)$/i;
// WhatsApp iOS: "[12/12/26, 10:15:30 PM] Name: message"
const WA_IOS = /^[‎‏]?\[(\d{1,2}[/.]\d{1,2}[/.]\d{2,4}),?[\s ]+(\d{1,2}:\d{2}(?::\d{2})?(?:[\s ]?[ap]\.?\s?m\.?)?)\][\s ]*(.*)$/i;
// "Name: message" after the WhatsApp date part. No colon = system line ("Messages are end-to-end encrypted").
const AUTHOR = /^([^:\n]{1,60}?):[\s ]/;

// Email
const FROM_LINE = /^[‎>\s]*From:\s*(.+)$/i;
const HEADER_LINE = /^[>\s]*(?:Sent|Date|To|Cc|Subject):/i;
const WROTE_LINE = /^[>\s]*On\s+(.+?)\s*wrote:\s*$/i;

function lines(text) {
  const out = [];
  let pos = 0;
  for (const line of text.split("\n")) {
    out.push({ line: line.replace(/\r$/, ""), start: pos });
    pos += line.length + 1;
  }
  return out;
}

// Trims spaces and blank lines at both ends of [start, end) and returns the message.
function makeMessage(full, start, end, author, time) {
  while (start < end && /\s/.test(full[start])) start++;
  while (end > start && /\s/.test(full[end - 1])) end--;
  return { author: author || null, time: time || null, text: full.slice(start, end), start, end };
}

function number(messages) {
  return messages.filter((m) => m.text).map((m, i) => ({ index: i + 1, ...m }));
}

function parseWhatsApp(text, rows) {
  const out = [];
  let current = null;
  for (const { line, start } of rows) {
    const m = WA_ANDROID.exec(line) || WA_IOS.exec(line);
    if (m) {
      if (current) out.push(current);
      const rest = m[3];
      const a = AUTHOR.exec(rest);
      if (!a) { current = null; continue; } // system message: skip
      const bodyStart = start + line.length - rest.length + a[0].length;
      current = { author: a[1].trim(), time: `${m[1]}, ${m[2]}`.replace(/ /g, " "), start: bodyStart, end: start + line.length };
    } else if (current) {
      current.end = start + line.length; // a line without a header continues the previous message
    }
  }
  if (current) out.push(current);
  return number(out.map((c) => makeMessage(text, c.start, c.end, c.author, c.time)));
}

function nameOf(s) {
  const name = s.replace(/<[^>]*>/g, "").replace(/["']/g, "").trim();
  return name || s.replace(/[<>]/g, "").trim();
}

// Email threads: a new message starts at a "From:" header block or an "On ... wrote:" line.
// Replies usually put the newest message on top, so messages are re-ordered by date when
// every message has a date, otherwise reversed if they were split on "wrote:" lines.
function parseEmail(text, rows) {
  const blocks = [];
  let current = null;
  let sawWrote = false;
  for (let i = 0; i < rows.length; i++) {
    const { line, start } = rows[i];
    const from = FROM_LINE.exec(line);
    const wrote = WROTE_LINE.exec(line);
    if (from || wrote) {
      if (current) blocks.push(current);
      sawWrote ||= Boolean(wrote);
      current = { author: null, time: null, start: start + line.length + 1, end: start + line.length + 1 };
      if (from) {
        current.author = nameOf(from[1]);
        // Skip the rest of the header block (Sent/Date/To/Subject lines).
        while (i + 1 < rows.length && HEADER_LINE.test(rows[i + 1].line)) {
          i++;
          const h = /^[>\s]*(?:Sent|Date):\s*(.+)$/i.exec(rows[i].line);
          if (h) current.time = h[1].trim();
          current.start = rows[i].start + rows[i].line.length + 1;
        }
      } else {
        // "On Mon, 14 Dec 2026 at 10:15, Asha Rao <asha@x.com> wrote:"
        const parts = wrote[1].split(/,\s*(?=[^,]*$)/);
        current.author = nameOf(parts.length > 1 ? parts[1] : wrote[1]);
        current.time = parts.length > 1 ? parts[0].trim() : null;
      }
      current.end = current.start;
    } else if (current) {
      current.end = start + line.length;
    } else {
      // Text before the first header (e.g. the newest reply, written above the quoted thread).
      current = { author: null, time: null, start, end: start + line.length };
    }
  }
  if (current) blocks.push(current);
  let messages = blocks.map((b) => makeMessage(text, Math.min(b.start, text.length), Math.max(Math.min(b.end, text.length), Math.min(b.start, text.length)), b.author, b.time)).filter((m) => m.text);

  const dates = messages.map((m) => Date.parse(String(m.time || "").replace(/\s+at\s+/i, " ")));
  if (messages.length > 1 && dates.every((d) => !Number.isNaN(d))) {
    messages = messages.map((m, i) => ({ m, d: dates[i] })).sort((a, b) => a.d - b.d).map((x) => x.m);
  } else if (sawWrote) {
    messages = messages.reverse();
  }
  return number(messages);
}

// Plain text: blocks separated by a blank line or a "---" line.
function parseBlocks(text, rows) {
  const out = [];
  let current = null;
  for (const { line, start } of rows) {
    if (!line.trim() || /^\s*-{3,}\s*$/.test(line)) {
      if (current) out.push(current);
      current = null;
    } else if (current) {
      current.end = start + line.length;
    } else {
      current = { start, end: start + line.length };
    }
  }
  if (current) out.push(current);
  return number(out.map((c) => makeMessage(text, c.start, c.end)));
}

export function threadFormat(text) {
  const rows = lines(String(text || ""));
  const wa = rows.filter((r) => WA_ANDROID.test(r.line) || WA_IOS.test(r.line)).length;
  if (wa >= 1) return "whatsapp";
  if (rows.some((r) => FROM_LINE.test(r.line) || WROTE_LINE.test(r.line))) return "email";
  return "blocks";
}

export function parseThread(text) {
  const full = String(text || "");
  const rows = lines(full);
  const format = threadFormat(full);
  if (format === "whatsapp") return parseWhatsApp(full, rows);
  if (format === "email") return parseEmail(full, rows);
  return parseBlocks(full, rows);
}

// Returns an error message for the user, or null if the thread is within limits.
export function threadLimitError(text, messages) {
  if (String(text || "").length > MAX_THREAD_CHARS) return `This conversation is too long. The limit is ${MAX_THREAD_CHARS.toLocaleString("en-IN")} characters: paste only the messages about this project.`;
  if (messages.length > MAX_MESSAGES) return `This conversation has ${messages.length} messages. The limit is ${MAX_MESSAGES}: paste only the messages about this project.`;
  if (!messages.length) return "No messages found. Paste the conversation text.";
  return null;
}

// Which message contains a position in the full text (or null).
export function messageAt(messages, pos) {
  return messages.find((m) => pos >= m.start && pos < m.end) || null;
}

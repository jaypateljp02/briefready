// Rule data used by the verifier. No AI involved here.

// Fields every project brief needs. If nothing in the request covers a field,
// the verifier adds it as "Missing".
// required: true  -> shown as Missing when the request says nothing about it.
// required: false -> only shown when the request mentions it.
export const BRIEF_FIELDS = [
  { id: "deliverable", label: "What is being built", required: true, question: "What exactly should be delivered (website, app, design, other)?" },
  { id: "pages", label: "Pages or screens", required: true, question: "Which pages or screens do you need?" },
  { id: "features", label: "Features", required: true, question: "What should users be able to do (e.g. contact form, booking, payments, login)?" },
  { id: "design", label: "Look and style", required: false, question: "Can you share 1-2 websites or apps whose look you like?" },
  { id: "content", label: "Content (text, images)", required: true, question: "Who will provide the text, images and logo?" },
  { id: "deadline", label: "Deadline", required: true, question: "What exact date do you need this delivered or live by?" },
  { id: "budget", label: "Budget", required: true, question: "What budget range do you have in mind?" },
  { id: "done", label: "Definition of done", required: true, question: "What counts as finished: design only, a live site, hosting and domain, handover or training?" },
  { id: "other", label: "Other constraints", required: false, question: "Are there any other requirements or limits we should know about?" },
];

export const FIELD_IDS = BRIEF_FIELDS.map((f) => f.id);

// Order in which open fields are asked about (most important first).
export const FIELD_PRIORITY = ["deadline", "budget", "deliverable", "pages", "features", "content", "design", "done", "other"];

// Which brief field a vague word belongs to.
export const TERM_FIELD = {
  asap: "deadline", "as soon as possible": "deadline", quickly: "deadline", quick: "deadline",
  fast: "other", // usually site speed ("fast-loading"), seen in real job posts; the question asks which
  soon: "deadline", urgent: "deadline",
  modern: "design", simple: "design", basic: "features", clean: "design", minimal: "design",
  sleek: "design", nice: "design", beautiful: "design", attractive: "design", premium: "design",
  professional: "design", "user-friendly": "features", "user friendly": "features", "easy to use": "features",
  "high quality": "other", best: "other", scalable: "other", secure: "other",
  cheap: "budget", affordable: "budget", "low budget": "budget", "tight budget": "budget", "budget is tight": "budget",
  some: "other", few: "other", etc: "other", "and so on": "other", "similar to": "design",
};

// Vague words and the question each one should trigger.
// Matched as whole words or phrases, case-insensitive.
export const VAGUE_TERMS = [
  { term: "asap", question: "When you say \"ASAP\", what exact date do you need it by?" },
  { term: "as soon as possible", question: "What exact date do you need it by?" },
  { term: "quickly", question: "When you say \"quickly\", what exact date do you need it by?" },
  { term: "quick", question: "When you say \"quick\", what exact date do you need it by?" },
  { term: "fast", question: "Does \"fast\" refer to the delivery date or how fast the site loads? If delivery, what date?" },
  { term: "soon", question: "What exact date is \"soon\"?" },
  { term: "urgent", question: "What is the exact deadline?" },
  { term: "modern", question: "What does \"modern\" mean to you? Can you share 1-2 sites whose look you like?" },
  { term: "simple", question: "What does \"simple\" mean here: few pages, few features, or a minimal look?" },
  { term: "basic", question: "Which features are included in \"basic\"?" },
  { term: "clean", question: "Can you share an example of a \"clean\" design you like?" },
  { term: "minimal", question: "Can you share an example of the \"minimal\" style you want?" },
  { term: "sleek", question: "Can you share an example of the \"sleek\" style you want?" },
  { term: "nice", question: "What would make it look \"nice\" to you? Any examples?" },
  { term: "beautiful", question: "Can you share examples of designs you find \"beautiful\"?" },
  { term: "attractive", question: "Can you share examples of designs you find attractive?" },
  { term: "premium", question: "What makes a design feel \"premium\" to you? Any reference sites?" },
  { term: "professional", question: "What should \"professional\" look like? Any reference sites?" },
  { term: "user-friendly", question: "Who are the users, and what must be easy for them to do?" },
  { term: "user friendly", question: "Who are the users, and what must be easy for them to do?" },
  { term: "easy to use", question: "Who are the users, and what must be easy for them to do?" },
  { term: "high quality", question: "How will we judge \"high quality\"? Any specific standard?" },
  { term: "best", question: "What does \"best\" mean here, measured how?" },
  { term: "scalable", question: "How many users or how much growth should it handle?" },
  { term: "secure", question: "Which security needs apply (login, payments, personal data)?" },
  { term: "cheap", question: "What is the exact budget?" },
  { term: "affordable", question: "What is the exact budget?" },
  { term: "low budget", question: "What is the exact budget range?" },
  { term: "tight budget", question: "What is the exact budget range?" },
  { term: "budget is tight", question: "What is the exact budget range?" },
  { term: "some", question: "How many exactly, when you say \"some\"?" },
  { term: "few", question: "How many exactly, when you say \"a few\"?" },
  { term: "etc", question: "What else is included in \"etc.\"?" },
  { term: "and so on", question: "What else is included?" },
  { term: "similar to", question: "Which parts of the reference should match: layout, features or style?" },
];

// ---------- Hindi, Marathi and Hinglish vague words (reviewed by Jay, 15 Dec 2026) ----------
// Grouped by meaning. Each word becomes a vague term for its field, with an English
// question for the freelancer (the client's-language versions are in i18n.js).
// Some letters can be typed two ways (ढ़ / ढ, फ़ / फ), so both spellings are listed.

// Every word followed by every count word: before(["kuch"], ["pages"]) -> ["kuch pages"].
function before(words, counts) {
  return words.flatMap((w) => counts.map((c) => `${w} ${c}`));
}

export const INDIAN_VAGUE_GROUPS = [
  {
    meaning: "quickly / soon", field: "deadline",
    // "abhi" removed after review: too common ("abhi tak", "abhi bata raha hu").
    hinglish: ["jaldi", "jldi", "jaldi se", "turant"],
    hindi: ["जल्दी", "जल्द", "तुरंत"],
    marathi: ["लवकर", "लगेच", "ताबडतोब"],
  },
  {
    meaning: "cheap / low budget", field: "budget",
    hinglish: ["sasta", "kam budget", "budget kam", "kam paise"],
    hindi: ["सस्ता", "कम बजट"],
    marathi: ["स्वस्त", "कमी बजेट"],
  },
  {
    meaning: "simple / basic", field: "design",
    hinglish: ["simple sa", "basic sa", "normal sa"],
    hindi: ["सिंपल"], // not "साधारण": it usually means "approximately"
    marathi: ["साधं", "सोपं"],
  },
  {
    meaning: "good-looking / nice", field: "design",
    // "अच्छा" alone usually means "OK", so only "अच्छा सा" is flagged.
    hinglish: ["accha sa", "badhiya", "mast", "sundar"],
    hindi: ["अच्छा सा", "बढ़िया", "बढिया", "सुंदर"],
    marathi: ["छान", "भारी", "सुंदर"],
    // Words that only count in some languages (checked by findVagueTerms):
    // "mast" is also an English word; "भारी" means "great" in Marathi but "heavy" in Hindi.
    onlyIn: { mast: ["hinglish", "hi", "mr"], "भारी": ["mr"] },
  },
  {
    // "kuch / thoda" (and कुछ, थोड़ा, काही, थोडं) alone are too common
    // ("thoda wait karo"), so they are flagged only before a count word.
    meaning: "some / a few", field: "other",
    hinglish: before(["kuch", "thoda", "thode"], ["pages", "page", "screens", "features", "photos"]),
    hindi: before(["कुछ", "थोड़ा", "थोडा", "थोड़े", "थोडे"], ["पेज", "पेजेस", "स्क्रीन", "फ़ीचर", "फीचर", "फ़ोटो", "फोटो"]),
    marathi: before(["काही", "थोडं", "थोडे"], ["पेज", "पेजेस", "स्क्रीन", "फीचर्स", "फोटो"]),
  },
  {
    // Roman "aadi" removed after review: it is also a first name. आदि stays.
    meaning: "etc.", field: "other",
    hinglish: ["vagaira"],
    hindi: ["वगैरह", "आदि"],
    marathi: ["वगैरे", "इत्यादी"],
  },
  {
    meaning: "like (a reference)", field: "design",
    hinglish: ["jaisa", "jaise"],
    hindi: ["जैसा", "जैसे"],
    marathi: ["सारखं", "सारखे"],
  },
];

// English question shown to the freelancer for each group's field.
const INDIAN_QUESTION = {
  deadline: (t) => `When you say "${t}", what exact date do you need it by?`,
  budget: () => "What is the exact budget range?",
  design: (t) => `What does "${t}" mean to you? Can you share 1-2 sites whose look you like?`,
  other: (t) => `What exactly, or how many exactly, when you say "${t}"?`,
};

for (const g of INDIAN_VAGUE_GROUPS) {
  for (const term of new Set([...g.hinglish, ...g.hindi, ...g.marathi])) {
    if (TERM_FIELD[term]) continue;
    TERM_FIELD[term] = g.field;
    const entry = { term, question: INDIAN_QUESTION[g.field](term) };
    if (g.onlyIn?.[term]) entry.languages = g.onlyIn[term]; // checked by findVagueTerms
    VAGUE_TERMS.push(entry);
  }
}

// Max characters accepted from the user.
export const MAX_INPUT_CHARS = 6000;

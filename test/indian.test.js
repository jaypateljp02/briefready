// Run with: node --test
// Hindi, Marathi and Hinglish rules (words reviewed by Jay, 15 Dec 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { findVagueTerms, buildReview } from "../src/core/verifier.js";
import { verifyAnswer } from "../src/core/answers.js";
import { t, templateQuestion, FIELD_QUESTIONS, VAGUE_QUESTIONS } from "../src/core/i18n.js";
import { BRIEF_FIELDS, INDIAN_VAGUE_GROUPS } from "../src/core/rules.js";

const terms = (text) => findVagueTerms(text).map((v) => [v.text, v.field]);

test("Hinglish vague words are flagged with the right field", () => {
  assert.deepEqual(terms("Bhai website jaldi chahiye, sasta hona chahiye, simple sa design"), [
    ["jaldi", "deadline"], ["sasta", "budget"], ["simple sa", "design"],
  ]);
});

test("Hindi vague words are flagged, including both spellings of ढ़", () => {
  assert.deepEqual(terms("हमें जल्दी एक सस्ता और बढ़िया वेबसाइट चाहिए"), [["जल्दी", "deadline"], ["सस्ता", "budget"], ["बढ़िया", "design"]]);
  assert.deepEqual(terms("बढिया"), [["बढिया", "design"]]);
});

test("Marathi vague words are flagged", () => {
  assert.deepEqual(terms("आम्हाला लवकर वेबसाइट पाहिजे, स्वस्त आणि छान"), [["लवकर", "deadline"], ["स्वस्त", "budget"], ["छान", "design"]]);
});

test("a vague word inside a longer word is not flagged", () => {
  assert.deepEqual(terms("सस्तापन"), []);
  assert.deepEqual(terms("jaldiyon"), []);
});

test("the review flags them and asks a question in English for the freelancer", () => {
  const r = buildReview("Website jaldi chahiye", null);
  const it = r.items.find((i) => i.quote === "jaldi");
  assert.equal(it.label, "Unclear");
  assert.match(r.questions.find((q) => q.field === "deadline").question, /"jaldi", what exact date/);
});

test("client answers: vague Hindi/Marathi stays Unclear, concrete becomes Confirmed", () => {
  assert.equal(verifyAnswer("deadline", "जल्दी").status, "Unclear");
  assert.equal(verifyAnswer("deadline", "लवकर").code, "vague");
  assert.equal(verifyAnswer("deadline", "20 जनवरी").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "२० जानेवारी").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "3 हफ़्ते में").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "do hafte").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "20 में").status, "Unclear", "में (in) is not मे (May)");
  assert.equal(verifyAnswer("budget", "15 हज़ार").status, "Confirmed");
  assert.equal(verifyAnswer("budget", "सस्ता").code, "vague");
  assert.equal(verifyAnswer("pages", "होम, मेनू और संपर्क").status, "Confirmed");
  assert.equal(verifyAnswer("pages", "5 पेज").status, "Confirmed");
  for (const s of ["पता नहीं", "माहीत नाही", "pata nahi", "कुछ भी"]) assert.equal(verifyAnswer("budget", s).code, "no_answer", s);
});

test("every client-page string and question exists in Hindi and Marathi", async () => {
  const keys = ["client.title", "client.privacy", "client.ok", "client.more", "reason.vague", "reason.need_date", "client.retry"];
  for (const lang of ["hi", "mr"]) {
    for (const k of keys) assert.notEqual(t(lang, k), t("en", k), `${lang} ${k}`);
    for (const f of BRIEF_FIELDS) assert.ok(FIELD_QUESTIONS[f.id][lang], `${lang} field ${f.id}`);
    for (const g of INDIAN_VAGUE_GROUPS) assert.ok(VAGUE_QUESTIONS[g.field][lang], `${lang} vague ${g.field}`);
  }
  assert.equal(t("hi", "client.title", { title: "Bakery" }), "आपके प्रोजेक्ट के बारे में सवाल: Bakery");
  assert.equal(templateQuestion("mr", "deadline", "लवकर"), "\"लवकर\" म्हणजे नक्की कोणत्या तारखेपर्यंत?");
  assert.equal(templateQuestion("hi", "budget"), "आपका बजट लगभग कितना है?");
  assert.equal(templateQuestion("xx", "pages"), "Which pages or screens do you need?");
});

test("review decisions: abhi, अच्छा, kuch, aadi, jaise, भारी", () => {
  assert.deepEqual(terms("abhi tak kuch nahi bheja"), [], "abhi and kuch alone are not flagged");
  assert.deepEqual(terms("अच्छा, ठीक है"), [], "अच्छा alone means OK");
  assert.deepEqual(terms("अच्छा सा डिज़ाइन चाहिए"), [["अच्छा सा", "design"]]);
  assert.deepEqual(terms("kuch pages chahiye"), [["kuch pages", "other"]]);
  assert.deepEqual(terms("कुछ पेज और काही पेज"), [["कुछ पेज", "other"], ["काही पेज", "other"]]);
  assert.deepEqual(terms("Aadi will send the logo"), [], "aadi is also a name");
  assert.deepEqual(terms("लोगो, फ़ोटो आदि"), [["आदि", "other"]]);
  assert.deepEqual(terms("Apple jaisa design"), [["jaisa", "design"]]);
  // भारी: "great" in Marathi, "heavy" in Hindi.
  assert.deepEqual(terms("आम्हाला भारी वेबसाइट पाहिजे आहे"), [["भारी", "design"]]);
  assert.deepEqual(terms("हमें भारी फ़ाइलें अपलोड करनी हैं, यह चाहिए"), []);
  assert.equal(verifyAnswer("design", "भारी", "mr").code, "vague");
  assert.notEqual(verifyAnswer("design", "भारी", "hi").code, "vague");
});

test("review decisions: mast only outside English, thoda only before a count word", () => {
  assert.deepEqual(terms("Bhai design ekdum mast chahiye, jaldi"), [["mast", "design"], ["jaldi", "deadline"]]);
  assert.equal(verifyAnswer("design", "mast", "hinglish").code, "vague");
  assert.deepEqual(terms("thoda wait karo bhai, photos bhejta hu"), [], "thoda alone is not flagged");
  assert.deepEqual(terms("thode pages aur chahiye"), [["thode pages", "other"]]);
  assert.deepEqual(terms("थोड़ा रुकिए, थोड़े पेज और चाहिए"), [["थोड़े पेज", "other"]]);
  assert.deepEqual(terms("थोडं थांबा, थोडे फोटो पाठवते आहे"), [["थोडे फोटो", "other"]]);
});

test("English requests are not affected by the new words", () => {
  assert.deepEqual(terms("Need a modern website quickly"), [["modern", "design"], ["quickly", "deadline"]]);
  assert.deepEqual(terms("The ship's mast should be in the logo"), [], "'mast' in English text is not flagged");
});

test("review corrections: साधारण, number words, दिवसात, lakh", () => {
  assert.ok(!terms("बजट साधारण 15 हजार है").some(([w]) => w === "साधारण"), "साधारण means approximately");
  assert.ok(!terms(templateQuestion("mr", "budget")).some(([w]) => w === "साधारण"), "our own budget question is not flagged");
  assert.equal(verifyAnswer("deadline", "das din mein", "hinglish").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "दस दिन में", "hi").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "दहा दिवसात", "mr").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "10 दिवसात", "mr").status, "Confirmed");
  assert.equal(verifyAnswer("budget", "2 lakh tak", "hinglish").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "dasha", "hinglish").status, "Unclear", "das only as a whole word");
});

test("review corrections: reviewed wording is in place", () => {
  assert.match(t("hi", "client.privacy"), /मिटा दिए जाएँगे।$/);
  assert.match(t("mr", "client.privacy"), /हटवली जातील\.$/);
  assert.match(t("hi", "reason.need_pages"), /होम, मेनू, संपर्क।$/);
  assert.match(FIELD_QUESTIONS.features.mr, /वेबसाइट किंवा ॲपवर/);
  assert.match(FIELD_QUESTIONS.features.hi, /वेबसाइट या ऐप पर/);
});

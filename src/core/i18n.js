// All text shown on the client answer page, plus the reasons verifyAnswer gives.
// English, Hindi ("hi") and Marathi ("mr"). Hindi/Marathi reviewed by Jay (docs/LANGUAGE_REVIEW.md).
// t(lang, key, vars) falls back to English when a language or key is missing.

export const LANGUAGES = ["en", "hi", "mr"];

const STRINGS = {
  en: {
    "client.title": "Questions about your project: {title}",
    "client.intro": "Please answer as clearly as you can. Each answer is saved and checked automatically when you stop typing.",
    "client.placeholder": "Type your answer",
    "client.save": "Save",
    "client.update": "Update answer",
    "client.saving": "Saving…",
    "client.checking": "Checking…",
    "client.sendAll": "Send all answers",
    "client.sentSome": "Thank you, your answers are sent. {left} question(s) still have no answer: you can answer them any time.",
    "client.ok": "Clear, thank you",
    "client.more": "Could you be more specific?",
    "client.progress": "{done} of {total} answered",
    "client.allDone": "All done, thank you! You can close this page. You can still change an answer.",
    "client.privacy": "Your answers are shared only with the person who sent this link and are deleted automatically after 7 days.",
    "client.loading": "Loading questions…",
    "client.expired.title": "This link has expired",
    "client.expired.body": "Links work for 7 days. Please ask the person who sent it for a new one.",
    "client.closed": "The sender has closed this link, so answers can no longer be changed.",
    "client.error.load": "The questions did not load. Your connection may be slow. Please try again.",
    "client.retry": "Try again",
    "client.error.save": "Could not save. Please check your connection and try again.",
    "client.tooLong": "Please keep your answer under {max} characters.",
    "client.footer": "Made with BriefReady",

    "reason.ok": "Clear answer.",
    "reason.no_answer": "No clear answer yet.",
    "reason.vague": "\"{term}\" can mean different things to different people.",
    "reason.need_date": "Please give an exact date, e.g. 20 January.",
    "reason.need_amount": "Please give an amount, e.g. ₹15,000 or ₹10k–₹20k.",
    "reason.need_pages": "Please list the pages or give a number, e.g. Home, Menu, Contact.",
    "reason.too_short": "Please add a little more detail.",
  },

  // Hindi and Marathi: every line is listed in docs/LANGUAGE_REVIEW.md (reviewed).
  hi: {
    "client.title": "आपके प्रोजेक्ट के बारे में सवाल: {title}",
    "client.intro": "कृपया जितना हो सके साफ़-साफ़ जवाब दें। लिखना रोकते ही हर जवाब अपने-आप सेव होकर जाँचा जाता है।",
    "client.placeholder": "अपना जवाब लिखें",
    "client.save": "सेव करें",
    "client.update": "जवाब बदलें",
    "client.saving": "सेव हो रहा है…",
    "client.checking": "जाँच हो रही है…",
    "client.sendAll": "सभी जवाब भेजें",
    "client.sentSome": "धन्यवाद, आपके जवाब भेज दिए गए हैं। {left} सवालों के जवाब अभी बाकी हैं: आप उन्हें कभी भी दे सकते हैं।",
    "client.ok": "साफ़ है, धन्यवाद",
    "client.more": "क्या आप थोड़ा और साफ़ बता सकते हैं?",
    "client.progress": "{total} में से {done} सवालों के जवाब दिए गए",
    "client.allDone": "सब हो गया, धन्यवाद! आप यह पेज बंद कर सकते हैं। आप अब भी कोई जवाब बदल सकते हैं।",
    "client.privacy": "आपके जवाब सिर्फ़ उसी व्यक्ति को दिखेंगे जिसने यह लिंक भेजा है, और 7 दिन बाद अपने-आप मिटा दिए जाएँगे।",
    "client.loading": "सवाल लोड हो रहे हैं…",
    "client.expired.title": "इस लिंक की समय-सीमा खत्म हो गई है",
    "client.expired.body": "लिंक 7 दिन तक काम करते हैं। कृपया भेजने वाले से नया लिंक माँगें।",
    "client.closed": "भेजने वाले ने यह लिंक बंद कर दिया है, इसलिए अब जवाब बदले नहीं जा सकते।",
    "client.error.load": "सवाल लोड नहीं हुए। शायद आपका इंटरनेट धीमा है। कृपया फिर से कोशिश करें।",
    "client.retry": "फिर से कोशिश करें",
    "client.error.save": "सेव नहीं हो पाया। कृपया इंटरनेट चेक करके फिर से कोशिश करें।",
    "client.tooLong": "कृपया जवाब {max} अक्षरों से छोटा रखें।",
    "client.footer": "BriefReady से बनाया गया",

    "reason.ok": "जवाब साफ़ है।",
    "reason.no_answer": "अभी तक साफ़ जवाब नहीं मिला।",
    "reason.vague": "\"{term}\" का मतलब हर किसी के लिए अलग हो सकता है।",
    "reason.need_date": "कृपया पक्की तारीख बताएँ, जैसे 20 जनवरी।",
    "reason.need_amount": "कृपया रकम बताएँ, जैसे ₹15,000 या ₹10k–₹20k।",
    "reason.need_pages": "कृपया पेजों के नाम या उनकी संख्या बताएँ, जैसे होम, मेनू, संपर्क।",
    "reason.too_short": "कृपया थोड़ा और विस्तार से बताएँ।",
  },
  mr: {
    "client.title": "तुमच्या प्रोजेक्टबद्दल प्रश्न: {title}",
    "client.intro": "कृपया शक्य तितकं स्पष्ट उत्तर द्या. लिहिणं थांबवताच प्रत्येक उत्तर आपोआप सेव्ह होऊन तपासलं जातं.",
    "client.placeholder": "तुमचं उत्तर लिहा",
    "client.save": "सेव्ह करा",
    "client.update": "उत्तर बदला",
    "client.saving": "सेव्ह होत आहे…",
    "client.checking": "तपासत आहोत…",
    "client.sendAll": "सगळी उत्तरं पाठवा",
    "client.sentSome": "धन्यवाद, तुमची उत्तरं पाठवली आहेत. {left} प्रश्नांची उत्तरं अजून बाकी आहेत: ती तुम्ही कधीही देऊ शकता.",
    "client.ok": "स्पष्ट आहे, धन्यवाद",
    "client.more": "तुम्ही थोडं अजून स्पष्ट सांगू शकाल का?",
    "client.progress": "{total} पैकी {done} प्रश्नांची उत्तरं दिली",
    "client.allDone": "सगळं झालं, धन्यवाद! तुम्ही हे पेज बंद करू शकता. तुम्ही अजूनही उत्तर बदलू शकता.",
    "client.privacy": "तुमची उत्तरं फक्त ही लिंक पाठवणाऱ्या व्यक्तीलाच दिसतील आणि 7 दिवसांनंतर आपोआप हटवली जातील.",
    "client.loading": "प्रश्न लोड होत आहेत…",
    "client.expired.title": "या लिंकची मुदत संपली आहे",
    "client.expired.body": "लिंक 7 दिवस चालते. कृपया पाठवणाऱ्याकडून नवीन लिंक मागा.",
    "client.closed": "पाठवणाऱ्याने ही लिंक बंद केली आहे, त्यामुळे आता उत्तरं बदलता येणार नाहीत.",
    "client.error.load": "प्रश्न लोड झाले नाहीत. कदाचित तुमचं इंटरनेट हळू आहे. कृपया पुन्हा प्रयत्न करा.",
    "client.retry": "पुन्हा प्रयत्न करा",
    "client.error.save": "सेव्ह झालं नाही. कृपया इंटरनेट तपासून पुन्हा प्रयत्न करा.",
    "client.tooLong": "कृपया उत्तर {max} अक्षरांपेक्षा लहान ठेवा.",
    "client.footer": "BriefReady वापरून बनवलं",

    "reason.ok": "उत्तर स्पष्ट आहे.",
    "reason.no_answer": "अजून स्पष्ट उत्तर मिळालं नाही.",
    "reason.vague": "\"{term}\" याचा अर्थ प्रत्येकासाठी वेगळा असू शकतो.",
    "reason.need_date": "कृपया नक्की तारीख सांगा, उदा. 20 जानेवारी.",
    "reason.need_amount": "कृपया रक्कम सांगा, उदा. ₹15,000 किंवा ₹10k–₹20k.",
    "reason.need_pages": "कृपया पेजची नावं किंवा संख्या सांगा, उदा. होम, मेनू, संपर्क.",
    "reason.too_short": "कृपया थोडं अजून सविस्तर सांगा.",
  },
};

// Template question for each brief field, in each language (hi/mr reviewed).
export const FIELD_QUESTIONS = {
  deliverable: {
    en: "What exactly should be delivered (website, app, design, other)?",
    hi: "आपको ठीक-ठीक क्या चाहिए (वेबसाइट, ऐप, डिज़ाइन या कुछ और)?",
    mr: "तुम्हाला नक्की काय हवं आहे (वेबसाइट, ॲप, डिझाइन की आणखी काही)?",
  },
  pages: {
    en: "Which pages or screens do you need?",
    hi: "आपको कौन-कौन से पेज या स्क्रीन चाहिए?",
    mr: "तुम्हाला कोणती पेजेस किंवा स्क्रीन हव्या आहेत?",
  },
  features: {
    en: "What should users be able to do (e.g. contact form, booking, payments, login)?",
    hi: "लोग आपकी वेबसाइट या ऐप पर क्या-क्या कर सकें (जैसे कॉन्टैक्ट फ़ॉर्म, बुकिंग, पेमेंट, लॉगिन)?",
    mr: "लोकांना तुमच्या वेबसाइट किंवा ॲपवर काय काय करता यायला हवं (उदा. संपर्क फॉर्म, बुकिंग, पेमेंट, लॉगिन)?",
  },
  design: {
    en: "Can you share 1-2 websites or apps whose look you like?",
    hi: "क्या आप 1-2 ऐसी वेबसाइट या ऐप बता सकते हैं जिनका लुक आपको पसंद है?",
    mr: "तुम्हाला ज्यांचा लूक आवडतो अशा 1-2 वेबसाइट किंवा ॲप सांगू शकाल का?",
  },
  content: {
    en: "Who will provide the text, images and logo?",
    hi: "टेक्स्ट, फ़ोटो और लोगो कौन देगा?",
    mr: "मजकूर, फोटो आणि लोगो कोण देणार?",
  },
  deadline: {
    en: "What exact date do you need this delivered or live by?",
    hi: "आपको यह किस तारीख तक तैयार या लाइव चाहिए?",
    mr: "तुम्हाला हे कोणत्या तारखेपर्यंत तयार किंवा लाइव्ह हवं आहे?",
  },
  budget: {
    en: "What budget range do you have in mind?",
    hi: "आपका बजट लगभग कितना है?",
    mr: "तुमचं बजेट साधारण किती आहे?",
  },
  done: {
    en: "What counts as finished: design only, a live site, hosting and domain, handover or training?",
    hi: "काम पूरा कब माना जाएगा: सिर्फ़ डिज़ाइन, लाइव साइट, होस्टिंग और डोमेन, हैंडओवर या ट्रेनिंग?",
    mr: "काम पूर्ण कधी मानायचं: फक्त डिझाइन, लाइव्ह साइट, होस्टिंग आणि डोमेन, हँडओव्हर की ट्रेनिंग?",
  },
  other: {
    en: "Are there any other requirements or limits we should know about?",
    hi: "क्या कोई और ज़रूरत या शर्त है जो हमें पता होनी चाहिए?",
    mr: "आम्हाला माहीत असायला हवी अशी आणखी काही गरज किंवा अट आहे का?",
  },
};

// Question about a vague word, by the field it belongs to. {term} = the client's own word.
export const VAGUE_QUESTIONS = {
  deadline: {
    en: "When you say \"{term}\", what exact date do you need it by?",
    hi: "\"{term}\" से आपका मतलब किस तारीख तक है?",
    mr: "\"{term}\" म्हणजे नक्की कोणत्या तारखेपर्यंत?",
  },
  budget: {
    en: "What is the exact budget range?",
    hi: "आपका बजट ठीक-ठीक कितना है?",
    mr: "तुमचं बजेट नक्की किती आहे?",
  },
  design: {
    en: "What does \"{term}\" mean to you? Can you share 1-2 sites whose look you like?",
    hi: "\"{term}\" से आपका क्या मतलब है? क्या आप 1-2 ऐसी साइट बता सकते हैं जिनका लुक आपको पसंद है?",
    mr: "\"{term}\" म्हणजे तुम्हाला नक्की काय अपेक्षित आहे? तुम्हाला आवडणाऱ्या 1-2 साइट सांगू शकाल का?",
  },
  features: {
    en: "Which features are included in \"{term}\"?",
    hi: "\"{term}\" में कौन-कौन से फ़ीचर शामिल हैं?",
    mr: "\"{term}\" मध्ये कोणते फीचर्स येतात?",
  },
  other: {
    en: "What exactly, or how many exactly, when you say \"{term}\"?",
    hi: "\"{term}\" से आपका मतलब ठीक-ठीक कितना या क्या है?",
    mr: "\"{term}\" म्हणजे नक्की किती किंवा काय?",
  },
};

// Question about a contradiction found in a conversation. {before} / {after} = the client's own words.
export const CONTRADICTION_QUESTION = {
  en: "Earlier you wrote \"{before}\", but later \"{after}\". Which one is right?",
  hi: "पहले आपने लिखा था \"{before}\", लेकिन बाद में \"{after}\" लिखा। इनमें से कौन-सा सही है?",
  mr: "आधी तुम्ही \"{before}\" असं लिहिलं होतं, पण नंतर \"{after}\" असं लिहिलं. यापैकी कोणतं बरोबर आहे?",
};

// Names shown in the language selector.
export const LANGUAGE_LABELS = { en: "English", hi: "हिंदी", mr: "मराठी" };

// Template question in a language: about a vague word if given, otherwise about the field.
export function templateQuestion(lang, field, term) {
  const table = term ? VAGUE_QUESTIONS[field] || VAGUE_QUESTIONS.other : FIELD_QUESTIONS[field] || FIELD_QUESTIONS.other;
  return (table[lang] || table.en).replace("{term}", term || "");
}

export function t(lang, key, vars = {}) {
  const text = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

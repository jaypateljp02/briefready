# Language review: Hindi, Marathi and Hinglish

**Status:** Hindi/Marathi text was reviewed in two passes: Claude (chat) checked every row and proposed corrections; Jay read and approved all of them (15 Dec 2026). The corrections are applied (see the decisions table at the end of section 5).

**New since that review (client-page autosave, marked NEW or CHANGED in section 1):** `intro` (changed), `checking`, `sendAll`, `sentSome`. The per-question Save / Update / Saving texts are no longer shown, so they are not listed.

`{title}`, `{term}`, `{done}`, `{total}`, `{max}`, `{left}` are filled in by the app: keep them as they are.

This file is generated from the code (`src/core/i18n.js`, `src/core/rules.js`, `src/core/answers.js`), so it shows exactly what the app would use.

## 1. Client answer page

| Key | English | Hindi | Marathi | OK? |
| --- | --- | --- | --- | --- |
| title | Questions about your project: {title} | आपके प्रोजेक्ट के बारे में सवाल: {title} | तुमच्या प्रोजेक्टबद्दल प्रश्न: {title} |  |
| intro | Please answer as clearly as you can. Each answer is saved and checked automatically when you stop typing. | कृपया जितना हो सके साफ़-साफ़ जवाब दें। लिखना रोकते ही हर जवाब अपने-आप सेव होकर जाँचा जाता है। | कृपया शक्य तितकं स्पष्ट उत्तर द्या. लिहिणं थांबवताच प्रत्येक उत्तर आपोआप सेव्ह होऊन तपासलं जातं. | CHANGED |
| placeholder | Type your answer | अपना जवाब लिखें | तुमचं उत्तर लिहा |  |
| checking | Checking… | जाँच हो रही है… | तपासत आहोत… | NEW |
| sendAll | Send all answers | सभी जवाब भेजें | सगळी उत्तरं पाठवा | NEW |
| sentSome | Thank you, your answers are sent. {left} question(s) still have no answer: you can answer them any time. | धन्यवाद, आपके जवाब भेज दिए गए हैं। {left} सवालों के जवाब अभी बाकी हैं: आप उन्हें कभी भी दे सकते हैं। | धन्यवाद, तुमची उत्तरं पाठवली आहेत. {left} प्रश्नांची उत्तरं अजून बाकी आहेत: ती तुम्ही कधीही देऊ शकता. | NEW |
| ok | Clear, thank you | साफ़ है, धन्यवाद | स्पष्ट आहे, धन्यवाद |  |
| more | Could you be more specific? | क्या आप थोड़ा और साफ़ बता सकते हैं? | तुम्ही थोडं अजून स्पष्ट सांगू शकाल का? |  |
| progress | {done} of {total} answered | {total} में से {done} सवालों के जवाब दिए गए | {total} पैकी {done} प्रश्नांची उत्तरं दिली |  |
| allDone | All done, thank you! You can close this page. You can still change an answer. | सब हो गया, धन्यवाद! आप यह पेज बंद कर सकते हैं। आप अब भी कोई जवाब बदल सकते हैं। | सगळं झालं, धन्यवाद! तुम्ही हे पेज बंद करू शकता. तुम्ही अजूनही उत्तर बदलू शकता. |  |
| privacy | Your answers are shared only with the person who sent this link and are deleted automatically after 7 days. | आपके जवाब सिर्फ़ उसी व्यक्ति को दिखेंगे जिसने यह लिंक भेजा है, और 7 दिन बाद अपने-आप मिटा दिए जाएँगे। | तुमची उत्तरं फक्त ही लिंक पाठवणाऱ्या व्यक्तीलाच दिसतील आणि 7 दिवसांनंतर आपोआप हटवली जातील. |  |
| loading | Loading questions… | सवाल लोड हो रहे हैं… | प्रश्न लोड होत आहेत… |  |
| expired.title | This link has expired | इस लिंक की समय-सीमा खत्म हो गई है | या लिंकची मुदत संपली आहे |  |
| expired.body | Links work for 7 days. Please ask the person who sent it for a new one. | लिंक 7 दिन तक काम करते हैं। कृपया भेजने वाले से नया लिंक माँगें। | लिंक 7 दिवस चालते. कृपया पाठवणाऱ्याकडून नवीन लिंक मागा. |  |
| closed | The sender has closed this link, so answers can no longer be changed. | भेजने वाले ने यह लिंक बंद कर दिया है, इसलिए अब जवाब बदले नहीं जा सकते। | पाठवणाऱ्याने ही लिंक बंद केली आहे, त्यामुळे आता उत्तरं बदलता येणार नाहीत. |  |
| error.load | The questions did not load. Your connection may be slow. Please try again. | सवाल लोड नहीं हुए। शायद आपका इंटरनेट धीमा है। कृपया फिर से कोशिश करें। | प्रश्न लोड झाले नाहीत. कदाचित तुमचं इंटरनेट हळू आहे. कृपया पुन्हा प्रयत्न करा. |  |
| retry | Try again | फिर से कोशिश करें | पुन्हा प्रयत्न करा |  |
| error.save | Could not save. Please check your connection and try again. | सेव नहीं हो पाया। कृपया इंटरनेट चेक करके फिर से कोशिश करें। | सेव्ह झालं नाही. कृपया इंटरनेट तपासून पुन्हा प्रयत्न करा. |  |
| tooLong | Please keep your answer under {max} characters. | कृपया जवाब {max} अक्षरों से छोटा रखें। | कृपया उत्तर {max} अक्षरांपेक्षा लहान ठेवा. |  |
| footer | Made with BriefReady | BriefReady से बनाया गया | BriefReady वापरून बनवलं |  |

## 2. Feedback after the client saves an answer

Shown after "Could you be more specific?" when an answer is not clear enough.

| Reason | English | Hindi | Marathi | OK? |
| --- | --- | --- | --- | --- |
| ok | Clear answer. | जवाब साफ़ है। | उत्तर स्पष्ट आहे. |  |
| no_answer | No clear answer yet. | अभी तक साफ़ जवाब नहीं मिला। | अजून स्पष्ट उत्तर मिळालं नाही. |  |
| vague | "{term}" can mean different things to different people. | "{term}" का मतलब हर किसी के लिए अलग हो सकता है। | "{term}" याचा अर्थ प्रत्येकासाठी वेगळा असू शकतो. |  |
| need_date | Please give an exact date, e.g. 20 January. | कृपया पक्की तारीख बताएँ, जैसे 20 जनवरी। | कृपया नक्की तारीख सांगा, उदा. 20 जानेवारी. |  |
| need_amount | Please give an amount, e.g. ₹15,000 or ₹10k–₹20k. | कृपया रकम बताएँ, जैसे ₹15,000 या ₹10k–₹20k। | कृपया रक्कम सांगा, उदा. ₹15,000 किंवा ₹10k–₹20k. |  |
| need_pages | Please list the pages or give a number, e.g. Home, Menu, Contact. | कृपया पेजों के नाम या उनकी संख्या बताएँ, जैसे होम, मेनू, संपर्क। | कृपया पेजची नावं किंवा संख्या सांगा, उदा. होम, मेनू, संपर्क. |  |
| too_short | Please add a little more detail. | कृपया थोड़ा और विस्तार से बताएँ। | कृपया थोडं अजून सविस्तर सांगा. |  |

## 3. Questions for each brief field

| Field | English | Hindi | Marathi | OK? |
| --- | --- | --- | --- | --- |
| What is being built | What exactly should be delivered (website, app, design, other)? | आपको ठीक-ठीक क्या चाहिए (वेबसाइट, ऐप, डिज़ाइन या कुछ और)? | तुम्हाला नक्की काय हवं आहे (वेबसाइट, ॲप, डिझाइन की आणखी काही)? |  |
| Pages or screens | Which pages or screens do you need? | आपको कौन-कौन से पेज या स्क्रीन चाहिए? | तुम्हाला कोणती पेजेस किंवा स्क्रीन हव्या आहेत? |  |
| Features | What should users be able to do (e.g. contact form, booking, payments, login)? | लोग आपकी वेबसाइट या ऐप पर क्या-क्या कर सकें (जैसे कॉन्टैक्ट फ़ॉर्म, बुकिंग, पेमेंट, लॉगिन)? | लोकांना तुमच्या वेबसाइट किंवा ॲपवर काय काय करता यायला हवं (उदा. संपर्क फॉर्म, बुकिंग, पेमेंट, लॉगिन)? |  |
| Look and style | Can you share 1-2 websites or apps whose look you like? | क्या आप 1-2 ऐसी वेबसाइट या ऐप बता सकते हैं जिनका लुक आपको पसंद है? | तुम्हाला ज्यांचा लूक आवडतो अशा 1-2 वेबसाइट किंवा ॲप सांगू शकाल का? |  |
| Content (text, images) | Who will provide the text, images and logo? | टेक्स्ट, फ़ोटो और लोगो कौन देगा? | मजकूर, फोटो आणि लोगो कोण देणार? |  |
| Deadline | What exact date do you need this delivered or live by? | आपको यह किस तारीख तक तैयार या लाइव चाहिए? | तुम्हाला हे कोणत्या तारखेपर्यंत तयार किंवा लाइव्ह हवं आहे? |  |
| Budget | What budget range do you have in mind? | आपका बजट लगभग कितना है? | तुमचं बजेट साधारण किती आहे? |  |
| Definition of done | What counts as finished: design only, a live site, hosting and domain, handover or training? | काम पूरा कब माना जाएगा: सिर्फ़ डिज़ाइन, लाइव साइट, होस्टिंग और डोमेन, हैंडओवर या ट्रेनिंग? | काम पूर्ण कधी मानायचं: फक्त डिझाइन, लाइव्ह साइट, होस्टिंग आणि डोमेन, हँडओव्हर की ट्रेनिंग? |  |
| Other constraints | Are there any other requirements or limits we should know about? | क्या कोई और ज़रूरत या शर्त है जो हमें पता होनी चाहिए? | आम्हाला माहीत असायला हवी अशी आणखी काही गरज किंवा अट आहे का? |  |

## 4. Questions about a vague word

`{term}` is the client's own word, e.g. "jaldi" or "लवकर".

| Used for | English | Hindi | Marathi | OK? |
| --- | --- | --- | --- | --- |
| deadline | When you say "{term}", what exact date do you need it by? | "{term}" से आपका मतलब किस तारीख तक है? | "{term}" म्हणजे नक्की कोणत्या तारखेपर्यंत? |  |
| budget | What is the exact budget range? | आपका बजट ठीक-ठीक कितना है? | तुमचं बजेट नक्की किती आहे? |  |
| design | What does "{term}" mean to you? Can you share 1-2 sites whose look you like? | "{term}" से आपका क्या मतलब है? क्या आप 1-2 ऐसी साइट बता सकते हैं जिनका लुक आपको पसंद है? | "{term}" म्हणजे तुम्हाला नक्की काय अपेक्षित आहे? तुम्हाला आवडणाऱ्या 1-2 साइट सांगू शकाल का? |  |
| features | Which features are included in "{term}"? | "{term}" में कौन-कौन से फ़ीचर शामिल हैं? | "{term}" मध्ये कोणते फीचर्स येतात? |  |
| other | What exactly, or how many exactly, when you say "{term}"? | "{term}" से आपका मतलब ठीक-ठीक कितना या क्या है? | "{term}" म्हणजे नक्की किती किंवा काय? |  |

### When the client said two different things

`{before}` and `{after}` are the client's own words, copied exactly.

| English | Hindi | Marathi | OK? |
| --- | --- | --- | --- |
| Earlier you wrote "{before}", but later "{after}". Which one is right? | पहले आपने लिखा था "{before}", लेकिन बाद में "{after}" लिखा। इनमें से कौन-सा सही है? | आधी तुम्ही "{before}" असं लिहिलं होतं, पण नंतर "{after}" असं लिहिलं. यापैकी कोणतं बरोबर आहे? |  |

Other questions (written by the AI or by the freelancer) are translated by the AI when the link is sent. Code accepts a translation only if it is in Devanagari and keeps every word in quotes unchanged; otherwise the field's question from section 3 is used. The freelancer sees which questions were AI-translated before sending.

## 5. Vague words

Each word is flagged as Unclear in a request or a client answer, for the field shown.

| Meaning (English) | Field | Hinglish | Hindi | Marathi | OK? |
| --- | --- | --- | --- | --- | --- |
| quickly / soon | deadline | jaldi, jldi, jaldi se, turant | जल्दी, जल्द, तुरंत | लवकर, लगेच, ताबडतोब |  |
| cheap / low budget | budget | sasta, kam budget, budget kam, kam paise | सस्ता, कम बजट | स्वस्त, कमी बजेट |  |
| simple / basic | design | simple sa, basic sa, normal sa | सिंपल | साधं, सोपं |  |
| good-looking / nice | design | accha sa, badhiya, mast (only in Hinglish/Hindi/Marathi text), sundar | अच्छा सा, बढ़िया, बढिया, सुंदर | छान, भारी (only in Marathi text), सुंदर |  |
| some / a few | other | kuch pages, kuch page, kuch screens, kuch features, kuch photos, thoda pages, thoda page, thoda screens, thoda features, thoda photos, thode pages, thode page, thode screens, thode features, thode photos | कुछ पेज, कुछ पेजेस, कुछ स्क्रीन, कुछ फ़ीचर, कुछ फीचर, कुछ फ़ोटो, कुछ फोटो, थोड़ा पेज, थोड़ा पेजेस, थोड़ा स्क्रीन, थोड़ा फ़ीचर, थोड़ा फीचर, थोड़ा फ़ोटो, थोड़ा फोटो, थोडा पेज, थोडा पेजेस, थोडा स्क्रीन, थोडा फ़ीचर, थोडा फीचर, थोडा फ़ोटो, थोडा फोटो, थोड़े पेज, थोड़े पेजेस, थोड़े स्क्रीन, थोड़े फ़ीचर, थोड़े फीचर, थोड़े फ़ोटो, थोड़े फोटो, थोडे पेज, थोडे पेजेस, थोडे स्क्रीन, थोडे फ़ीचर, थोडे फीचर, थोडे फ़ोटो, थोडे फोटो | काही पेज, काही पेजेस, काही स्क्रीन, काही फीचर्स, काही फोटो, थोडं पेज, थोडं पेजेस, थोडं स्क्रीन, थोडं फीचर्स, थोडं फोटो, थोडे पेज, थोडे पेजेस, थोडे स्क्रीन, थोडे फीचर्स, थोडे फोटो |  |
| etc. | other | vagaira | वगैरह, आदि | वगैरे, इत्यादी |  |
| like (a reference) | design | jaisa, jaise | जैसा, जैसे | सारखं, सारखे |  |

### Decisions on risky words (already applied above, with tests)

| Word | Decision | Why |
| --- | --- | --- |
| abhi | Removed | Too common ("abhi tak", "abhi bata raha hu") |
| अच्छा | Only "अच्छा सा" is flagged | Alone it usually means "OK" |
| kuch / कुछ / काही | Only before a count word: pages, page, screens, features, photos ("kuch pages", "कुछ पेज", "काही पेज") | Alone it causes false alarms |
| thoda / थोड़ा / थोडं (and thode, थोड़े, थोडे) | Same rule as kuch: only before a count word ("thode pages", "थोड़े पेज") | Alone it is common ("thoda wait karo") |
| mast | Flagged only when the text is Hinglish, Hindi or Marathi | Also an English word |
| मे (May, Marathi month) | Kept as is | Hindi "में" (in) is different and is not matched (tested) |
| aadi | Roman "aadi" removed, आदि kept | "Aadi" is also a name |
| jaise / jaisa | Kept | Usually "like X", a real reference to clarify |
| भारी | Flagged only when the text (or the client link) is Marathi | In Hindi it means "heavy" |
| साधारण | Removed | Usually means "approximately" ("साधारण 15 हजार"); our Marathi budget question uses it |
| का (language detection) | Removed from the Hindi markers | Marathi questions end with "का?" ("सांगू शकाल का?") |
| das / दस / दहा, दिवसात, lakh | Added to the answer words | "10 din", "दहा दिवसात", "2 lakh" are clear answers |
| Privacy line, page examples, features question | Reworded as reviewed | Future tense; examples in the client's language; website or app |

## 6. Words the answer checker understands

A client answer is Confirmed when it contains one of these with a number (e.g. "20 जनवरी", "3 हफ़्ते", "15 हज़ार", "5 पेज").

| Group | Hinglish | Hindi | Marathi | OK? |
| --- | --- | --- | --- | --- |
| Months | – | जनवरी, फ़रवरी, फरवरी, मार्च, अप्रैल, मई, जून, जुलाई, अगस्त, सितंबर, सितम्बर, अक्टूबर, नवंबर, नवम्बर, दिसंबर, दिसम्बर | जानेवारी, फेब्रुवारी, मार्च, एप्रिल, मे, जून, जुलै, ऑगस्ट, सप्टेंबर, ऑक्टोबर, नोव्हेंबर, डिसेंबर |  |
| Number words (before a time or page word) | ek, do, teen, char, paanch, panch, das | एक, दो, तीन, चार, पाँच, पांच, दस | एक, दोन, तीन, चार, पाच, दहा |  |
| Time units ("in 3 weeks") | din, hafte, hafta, mahine, mahina | दिन, हफ़्ते, हफ्ते, हफ़्ता, हफ्ता, सप्ताह, महीने, महीना | दिवस, दिवसांत, दिवसात, आठवडे, आठवड्यात, आठवडा, महिने, महिन्यात, महिना |  |
| Amount words ("15 thousand") | hazaar, hazar, lakh, rupaye, rupay | हज़ार, हजार, लाख, रुपये, रुपए | हजार, लाख, रुपये |  |
| Page words ("5 pages") | – | पेज, पेजेस, पन्ने, स्क्रीन | पेज, पेजेस, पानं, स्क्रीन |  |
| Page names | – | होम, मेनू, संपर्क, गैलरी, हमारे बारे में | होम, मेनू, संपर्क, गॅलरी, आमच्याबद्दल |  |
| "I don't know" answers (stay Unclear) | pata nahi, pata nhi, malum nahi, kuch bhi, kuchh bhi, aap dekh lo | पता नहीं, मालूम नहीं, कुछ भी, आप देख लीजिए | माहीत नाही, माहिती नाही, काहीही, तुम्ही ठरवा |  |

## 7. Already live: language detection words (for information)

These only decide the "Detected: Hindi / Marathi / Hinglish" label. They are deployed (`src/core/language.js`). Corrections welcome.

- **Marathi:** आहे, आहेत, पाहिजे, करायचं, करायचे, लवकर, आणि, आम्हाला, मला, हवं, हवे, नाही, आमच्या, आमचा, कसं, काय
- **Hindi:** है, हैं, चाहिए, करना, और, हमें, मुझे, के, की, नहीं, लिए, हम, क्या, जल्दी
- **Hinglish:** hai, hain, chahiye, chaiye, karna, karo, bhai, mujhe, humein, hume, hamein, jaldi, accha, acha, kya, nahi, nahin, aur, liye, bhi, toh, wala, wali, sasta, thoda, kuch, kar, dena, chahte, yaar, ji

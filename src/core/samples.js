// Example requests for the "Try an example" buttons.
// kind "thread" switches the input to Conversation mode.
export const SAMPLES = [
  {
    name: "Hinglish WhatsApp chat",
    kind: "thread",
    text: `14/12/26, 9:12 pm - Rohit (Chai Point): Bhai mujhe apni chai shop ke liye website chahiye, jaldi
14/12/26, 9:13 pm - Rohit (Chai Point): Home, Menu aur Contact page chahiye. Budget 8000 hai, sasta rakhna
14/12/26, 9:20 pm - Jay: Done! Logo aur photos aap doge?
14/12/26, 9:26 pm - Rohit (Chai Point): Haan logo main bhej dunga
15/12/26, 10:05 am - Rohit (Chai Point): Ek Gallery page bhi add kar do, customers ke photos ke liye
15/12/26, 6:40 pm - Rohit (Chai Point): Budget 12000 tak kar sakte hain, but 25 December tak live chahiye`,
  },
  {
    name: "Marathi request",
    text: "नमस्कार, आम्हाला आमच्या मिसळ हॉटेलसाठी एक वेबसाइट हवी आहे. मेनू, फोटो गॅलरी आणि संपर्क पेज पाहिजे. ऑनलाइन टेबल बुकिंग असेल तर छान. बजेट ₹20,000 आहे आणि काम लवकर पूर्ण व्हायला हवं.",
  },
  {
    name: "Bakery WhatsApp chat",
    kind: "thread",
    text: `12/12/26, 10:15 pm - Priya (Sweet Crumbs): Hi! I need a website for my bakery, Sweet Crumbs.
12/12/26, 10:16 pm - Priya (Sweet Crumbs): Pages: Home, Menu and Contact. Budget ₹10,000. Need it by 10 January.
12/12/26, 10:22 pm - Jay: Sounds good! Do you have photos and the logo?
12/12/26, 10:30 pm - Priya (Sweet Crumbs): Yes, I will send the logo and photos of our cakes.
13/12/26, 9:05 am - Priya (Sweet Crumbs): Can we also add a Gallery page for cake photos? Budget can go up to ₹15,000.
14/12/26, 7:40 pm - Priya (Sweet Crumbs): Small change, the deadline is now 20 January because of the Christmas rush.
14/12/26, 7:41 pm - Priya (Sweet Crumbs): And we don't need online ordering for now.
15/12/26, 11:10 am - Priya (Sweet Crumbs): Actually my partner says we do need online ordering for cakes.`,
  },
  {
    name: "Internship email thread",
    kind: "thread",
    text: `From: Neha Kulkarni <neha@startup.example>
Sent: Monday, 7 December 2026 10:00
To: Intern Team
Subject: Attendance dashboard

Hi team, please build a web dashboard to track intern attendance. It needs a login page and a daily attendance table. Deadline: 18 December.

From: Neha Kulkarni <neha@startup.example>
Sent: Wednesday, 9 December 2026 16:20
To: Intern Team
Subject: RE: Attendance dashboard

One more thing: managers should be able to export the attendance as a CSV file.

From: Neha Kulkarni <neha@startup.example>
Sent: Friday, 11 December 2026 12:45
To: Intern Team
Subject: RE: Attendance dashboard

Also add a leave request form. Since the scope grew, the deadline moves to 23 December.`,
  },
  {
    name: "Bakery website",
    text: "Hi, we need a modern website for our bakery quickly. Should have our menu and a contact form. Budget is tight.",
  },
  {
    name: "Vague app idea",
    text: "Need a simple, user-friendly app for my gym ASAP. Members should be able to see some workout plans etc.",
  },
  {
    name: "Clear request",
    text: "Please build a 5-page website (Home, About, Services, Gallery, Contact) for my photography studio. I will provide all photos and text. Deadline: 20 January 2027. Budget: ₹25,000. Done means the site is live on my domain with hosting set up.",
  },
  {
    name: "Redesign request",
    text: "Our current site looks old. Make it clean and professional, similar to our competitor's site, and fast. Should we add online booking? Let us know.",
  },
];

// The one-click samples in the "Try it in 1 minute" box, with the label shown there.
export const QUICK_TRY = [
  { label: "English request", sample: "Bakery website" },
  { label: "Hinglish WhatsApp chat", sample: "Hinglish WhatsApp chat" },
  { label: "मराठी request (Marathi)", sample: "Marathi request" },
];

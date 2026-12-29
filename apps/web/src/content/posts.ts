export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] };

export type Post = {
  slug: string;
  date: string;
  accent: "primary" | "orange" | "indigo" | "gold" | "rose";
  title: string;
  excerpt: string;
  blocks: Block[];
};

export const posts: Post[] = [
  {
    slug: "family-medicine-routine",
    date: "2026-12-30",
    accent: "primary",
    title: "A calmer medicine routine for the whole family",
    excerpt:
      "When several people in one home take medicines, small habits matter more than clever tools. Here is a simple way to keep it all straight.",
    blocks: [
      {
        type: "p",
        text: "In many homes, one person quietly becomes the family's medicine manager. They remember who takes what, which box is nearly empty and which prescription needs renewing. It works until that person is busy, travelling or simply tired. A good routine should not depend on one person's memory.",
      },
      { type: "h2", text: "Give every person their own space" },
      {
        type: "p",
        text: "Mixing everyone's medicines into one list is the fastest way to lose track. Keep a separate list for each family member, whether that is on paper or in an app. Shifora uses family profiles for exactly this reason: you switch between people and each person's medicines and records stay apart.",
      },
      { type: "h2", text: "Copy from the prescription, do not rely on memory" },
      {
        type: "p",
        text: "When you add a medicine, take the name, strength and instructions directly from the prescription or the label. If you are unsure about something, ask your doctor or pharmacist rather than guessing. An organising tool should record what a professional told you, never invent it.",
      },
      { type: "h2", text: "Tie reminders to the day you already have" },
      {
        type: "ul",
        items: [
          "Choose reminder times that match real life, such as after breakfast or before bed, rather than perfect clock times.",
          "Keep the list short. Remove medicines you have finished so today's list shows only what matters.",
          "Mark each dose as taken or skipped when it happens, so anyone checking can see the true picture.",
        ],
      },
      { type: "h2", text: "Do a two-minute check each week" },
      {
        type: "p",
        text: "Once a week, glance at what is running low and what needs renewing. It takes two minutes and avoids the last-minute trip to the pharmacy. If something looks wrong, such as a medicine you do not recognise, speak to your pharmacist.",
      },
      { type: "h2", text: "Share the load" },
      {
        type: "p",
        text: "If more than one adult helps, agree who checks what. A shared habit is more reliable than a perfect system that only one person understands.",
      },
    ],
  },
  {
    slug: "before-and-after-the-clinic-visit",
    date: "2026-12-30",
    accent: "indigo",
    title: "Before and after the clinic visit: what to bring and what to keep",
    excerpt:
      "The visit itself is short. What you prepare beforehand and what you keep afterwards often decides how well care continues at home.",
    blocks: [
      {
        type: "p",
        text: "Appointments are brief, and it is easy to leave with half of what you meant to ask forgotten. A little preparation, and a place to keep what you learn, makes the next step much easier.",
      },
      { type: "h2", text: "Before you go" },
      {
        type: "ul",
        items: [
          "Write down your questions. Put the most important one first.",
          "Bring your current medicines or a clear list of them, including the ones you take for other conditions.",
          "Bring earlier prescriptions, reports and test results that relate to the visit.",
          "Note any changes since the last visit, such as new symptoms or side effects you want to mention.",
        ],
      },
      { type: "h2", text: "During the visit" },
      {
        type: "p",
        text: "If something is unclear, ask for it to be explained again. It is perfectly reasonable to ask the doctor to write down instructions or to repeat them while you note them. If you bring a family member, agree beforehand who will take notes.",
      },
      { type: "h2", text: "Right after the visit" },
      {
        type: "p",
        text: "Spend five minutes while it is fresh. Record any new or changed medicines exactly as written on the prescription, save a photo or scan of the prescription and any report, and note the date of the next appointment or test.",
      },
      { type: "h2", text: "Keep the follow-up with the records" },
      {
        type: "p",
        text: "Instructions are easiest to follow when they sit next to the documents they came from. Shifora keeps follow-up steps alongside your records, and lets you find a clinic, book an appointment and follow your live queue number. It is a way to stay organised between visits. It does not replace what your doctor tells you.",
      },
    ],
  },
  {
    slug: "check-what-ai-reads",
    date: "2026-12-30",
    accent: "orange",
    title: "Scanning a prescription with AI: why you should always check the result",
    excerpt:
      "AI can save you typing, but it can also misread a page. Here is how we think about it, and the habit we recommend.",
    blocks: [
      {
        type: "p",
        text: "Scanning a prescription or a medical document is convenient. Instead of typing every line, you take a photo and a tool reads the text for you. That convenience comes with a clear limit: reading handwriting, small print or a blurry photo is hard, and AI can get it wrong.",
      },
      { type: "h2", text: "What can go wrong" },
      {
        type: "ul",
        items: [
          "Similar-looking characters are confused, for example a 1 and a 7.",
          "Handwriting is read incorrectly or partly missed.",
          "Shadows, folds or glare hide part of the page.",
          "A line is attached to the wrong field, such as a strength placed under the wrong medicine.",
        ],
      },
      { type: "h2", text: "How Shifora handles it" },
      {
        type: "p",
        text: "When you scan a document in Shifora, the AI shows you what it found and you review and confirm every detail before anything is saved. The app does not suggest a medicine or a dose. You copy the details from your own prescription. The result is a record you have checked yourself.",
      },
      { type: "h2", text: "A simple checking habit" },
      {
        type: "ul",
        items: [
          "Hold the original next to the screen and compare each field, one by one.",
          "Pay most attention to names and numbers.",
          "If anything differs from the paper, correct it before confirming.",
          "If the paper itself is unclear, ask your pharmacist or doctor.",
        ],
      },
      { type: "h2", text: "The principle behind it" },
      {
        type: "p",
        text: "Tools should do the tedious part and leave the judgement to people. AI reading is a draft, and you are the final check. Shifora does not replace your doctor.",
      },
    ],
  },
  {
    slug: "why-reminders-should-work-offline",
    date: "2026-12-30",
    accent: "gold",
    title: "Why medicine reminders should work without internet",
    excerpt:
      "A reminder that needs a connection is a reminder that can fail at the worst moment. Here is the simple idea behind offline reminders.",
    blocks: [
      {
        type: "p",
        text: "Most of us have been somewhere with no signal: a lift, a basement clinic, a long drive, a village with patchy coverage, or just a day when the data ran out. A medicine reminder that depends on the internet can quietly stop working in exactly those places.",
      },
      { type: "h2", text: "Two ways to build a reminder" },
      {
        type: "p",
        text: "A reminder can be sent from a server over the internet, which means your phone must be online at the right moment to receive it. Or it can be scheduled on the phone itself, which then rings at the set time on its own, whether or not there is a connection.",
      },
      { type: "h2", text: "What Shifora does" },
      {
        type: "p",
        text: "Shifora schedules doses on your phone, so reminders still arrive when the connection does not. You can mark each dose as taken or skip it, for every family member.",
      },
      { type: "h2", text: "Things that help on any phone" },
      {
        type: "ul",
        items: [
          "Allow notifications for the app when asked.",
          "Check that battery saving settings are not stopping the app from running in the background, since some phones are strict about this.",
          "After changing the phone's time zone or restarting it, glance at tomorrow's reminders to be sure they look right.",
        ],
      },
      { type: "h2", text: "A reminder is a helper, not a guarantee" },
      {
        type: "p",
        text: "No app can promise that a notification will always appear, because phones differ and settings change. Treat reminders as a helpful nudge, keep your routine simple, and follow your doctor's instructions about your medicines.",
      },
    ],
  },
];

export function getPost(slug: string) {
  return posts.find((post) => post.slug === slug);
}

export function readingMinutes(post: Post) {
  const words = post.blocks
    .map((block) => (block.type === "ul" ? block.items.join(" ") : block.text))
    .join(" ")
    .split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

export default function PrivacyPolicyPage() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: 24, fontFamily: "system-ui", lineHeight: 1.6 }}>
      <h1>{"Shifora Privacy Policy (DRAFT - needs legal review)"}</h1>
      <p>{"Status: draft prepared for legal review. Do not publish as final until a qualified lawyer approves it and the operator details below are completed."}</p>
      <p>{"Operator: [legal entity name, address, contact email - to be completed by owner] Effective date: [to be set on publication]"}</p>
      <h2>{"What Shifora is\nShifora helps families keep health records, medicine schedules, clinic bookings and follow-up check-ins. Shifora does not diagnose, does not recommend or change medicines or doses, and is not a substitute for a doctor, dentist or pharmacist."}</h2>
      <h2>{"Data we collect\n- Account data: email address, role, language, age confirmation.\n- Profile data you enter: names, relation, birth date, blood group, allergies, conditions, emergency contacts, for you and family members you manage.\n- Health records you enter or upload: prescriptions, lab reports, radiographs, vitals, dose logs, follow-up answers, tooth records and treatment plans.\n- Clinic data: bookings, queue tokens, visits.\n- Technical data: push notification tokens, audit logs of access to patient records, error logs without health content.\n- Optional: blood donor opt-in details (blood group, city, last donation date). Your phone number is shared with a requester only after you accept their request."}</h2>
      <h2>{"How we use it\nOnly to provide the features you use: reminders, caregiver alerts you consent to, clinic queue updates, pharmacist review you request, and safety alerts. We do not sell personal data. We do not use health data for advertising."}</h2>
      <h2>{"AI document reading\nWhen enabled and only with your explicit consent, a document image may be sent to our AI provider to transcribe the text. The AI only transcribes; it does not advise. On the free AI tier, only bundled sample documents are processed and real uploads are rejected. [Owner/legal: confirm provider, tier, region and retention before real documents are processed.]"}</h2>
      <h2>{"Sharing\n- Family caregivers: only profiles and scope you grant; you can revoke any time.\n- Clinics and professionals: only during bookings, visits and queues you use.\n- Pharmacists: only prescriptions you submit for review, without your identity.\n- Share links: only the summary in the link, expiring by default in 24 hours, revocable.\n- Service providers: hosting, database/storage (Supabase), push notification delivery (Expo/Apple/Google), AI transcription provider when enabled."}</h2>
      <h2>{"Retention and deletion\nData is kept while your account is active. You can export your data in the app and delete your account in the app; deletion removes your records and uploaded files. [Legal: confirm any records that must be retained by law.]"}</h2>
      <h2>{"Security\nEncryption in transit (TLS) and at rest by our providers, private file storage with signed URLs, row-level security on database tables, access logging, and generic notification text that contains no health data."}</h2>
      <h2>{"Your rights\nAccess, export, correction and deletion in the app. Contact [privacy email] for other requests. Consent can be withdrawn in the app; withdrawal stops future processing that relied on it."}</h2>
      <h2>{"Children\nAccounts are for adults 18+. Adults may manage records for children and parents as family profiles."}</h2>
      <h2>{"Changes\nMaterial changes will be announced in the app before they take effect."}</h2>
    </main>
  );
}

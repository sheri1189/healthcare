export const screenIds = [
  "home",
  "medicines",
  "add-medicine",
  "records",
  "clinics",
  "settings-language",
  "settings-features",
  "settings-roles",
  "settings-privacy",
] as const;

export type ScreenId = (typeof screenIds)[number];

export const screenFiles: Record<ScreenId, { src: string; width: number; height: number }> = {
  home: { src: "/screenshots/home.jpg", width: 540, height: 1547 },
  medicines: { src: "/screenshots/medicines.jpg", width: 738, height: 1600 },
  "add-medicine": { src: "/screenshots/add-medicine.jpg", width: 540, height: 1539 },
  records: { src: "/screenshots/records.jpg", width: 540, height: 1547 },
  clinics: { src: "/screenshots/clinics.jpg", width: 738, height: 1600 },
  "settings-language": { src: "/screenshots/settings-language.jpg", width: 540, height: 1515 },
  "settings-features": { src: "/screenshots/settings-features.jpg", width: 738, height: 1600 },
  "settings-roles": { src: "/screenshots/settings-roles.jpg", width: 738, height: 1600 },
  "settings-privacy": { src: "/screenshots/settings-privacy.jpg", width: 738, height: 1600 },
};

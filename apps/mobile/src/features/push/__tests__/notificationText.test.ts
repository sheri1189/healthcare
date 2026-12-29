import ar from '@/i18n/locales/ar.json';
import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';
import tr from '@/i18n/locales/tr.json';

const locales = { ar, de, en, es, fr, tr };

describe('local notification text', () => {
  it('contains no health data placeholders in any language', () => {
    for (const locale of Object.values(locales)) {
      const texts = [
        locale.medicines.notification.title,
        locale.medicines.notification.body,
        locale.followups.notification.title,
        locale.followups.notification.body,
      ];
      for (const text of texts) {
        expect(text).not.toContain('{{');
        expect(text.length).toBeGreaterThan(0);
      }
    }
  });

  it('has push status strings in every language', () => {
    for (const locale of Object.values(locales)) {
      expect(locale.caregivers.pushTitle.length).toBeGreaterThan(0);
      expect(locale.caregivers.pushEnabled.length).toBeGreaterThan(0);
      expect(locale.caregivers.pushDenied.length).toBeGreaterThan(0);
      expect(locale.caregivers.pushNeedsBuild.length).toBeGreaterThan(0);
      expect(locale.caregivers.pushNote.length).toBeGreaterThan(0);
    }
  });
});

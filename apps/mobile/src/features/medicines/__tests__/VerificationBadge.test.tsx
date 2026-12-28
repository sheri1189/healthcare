import { renderWithTheme } from '@/test/render';

import { VerificationBadge } from '../VerificationBadge';

describe('VerificationBadge', () => {
  it('warns when an AI medicine has not been pharmacist-checked', async () => {
    const { findByText } = await renderWithTheme(
      <VerificationBadge source="ai" verificationStatus="unverified" />,
    );
    expect(await findByText('Not pharmacist-checked')).toBeTruthy();
  });

  it('shows the checked state once verified', async () => {
    const { findByText } = await renderWithTheme(
      <VerificationBadge source="ai" verificationStatus="verified" />,
    );
    expect(await findByText('Pharmacist-checked')).toBeTruthy();
  });

  it('shows nothing for a manually entered medicine', async () => {
    const { queryByText } = await renderWithTheme(
      <VerificationBadge source="manual" verificationStatus="unverified" />,
    );
    expect(queryByText('Not pharmacist-checked')).toBeNull();
    expect(queryByText('Pharmacist-checked')).toBeNull();
  });
});

import { fireEvent } from '@testing-library/react-native';
import { useState } from 'react';

import { renderWithTheme } from '@/test/render';

import { CodeInput, sanitizeCode } from '../CodeInput';

function Harness({ onComplete }: { onComplete?: (code: string) => void }) {
  const [value, setValue] = useState('');
  return <CodeInput label="Code" value={value} onChange={setValue} onComplete={onComplete} />;
}

describe('CodeInput', () => {
  it('keeps only digits and trims to the length', () => {
    expect(sanitizeCode('12 34-56789', 6)).toBe('123456');
    expect(sanitizeCode('abc', 6)).toBe('');
  });

  it('fills boxes as the user types', async () => {
    const { getByLabelText, getByText } = await renderWithTheme(<Harness />);
    await fireEvent.changeText(getByLabelText('Code'), '48');
    expect(getByText('4', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('8', { includeHiddenElements: true })).toBeTruthy();
  });

  it('accepts a pasted code and reports completion once', async () => {
    const onComplete = jest.fn();
    const { getByLabelText } = await renderWithTheme(<Harness onComplete={onComplete} />);
    await fireEvent.changeText(getByLabelText('Code'), '123 456');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('ignores non digits', async () => {
    const onComplete = jest.fn();
    const { getByLabelText } = await renderWithTheme(<Harness onComplete={onComplete} />);
    await fireEvent.changeText(getByLabelText('Code'), 'abcdef');
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('shows an error message', async () => {
    const { getByText } = await renderWithTheme(
      <CodeInput label="Code" value="" onChange={jest.fn()} error="Wrong code" />,
    );
    expect(getByText('Wrong code')).toBeTruthy();
  });
});

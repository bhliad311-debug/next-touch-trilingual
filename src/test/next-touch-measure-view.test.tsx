import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { messages } from '@/lib/next-touch/locales';
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'en', t: (k: keyof typeof messages.en) => messages.en[k] ?? k }) }));
import { MeasurePanel } from '@/components/next-touch/measure-panel';

const add = (metric: string, values: string[]) => {
  fireEvent.click(screen.getByRole('button', { name: 'Add result' }));
  const form = screen.getByRole('region', { name: 'Add result' });
  fireEvent.change(within(form).getByLabelText('Metric'), { target: { value: `${metric}@1` } });
  values.forEach((v, i) => fireEvent.change(within(form).getByLabelText(new RegExp(`^Attempt ${i + 1}`)), { target: { value: v } }));
  fireEvent.click(within(form).getByRole('button', { name: 'Review before saving' }));
  return form;
};

describe('measurements panel', () => {
  it('needs confirmation, keeps fields on a bad value, labels the best attempt and derives 76 cm', () => {
    render(<MeasurePanel athleteId="a1" userId="u1" canWrite />);
    expect(screen.getByText(/not connected yet/)).toBeTruthy();
    const bad = add('approach_touch', ['310', '-4']);
    expect(screen.getByRole('alert').textContent).toMatch(/valid number/);
    expect((within(bad).getByLabelText(/^Attempt 1/) as HTMLInputElement).value).toBe('310');
    fireEvent.change(within(bad).getByLabelText(/^Attempt 2/), { target: { value: '306' } });
    fireEvent.click(within(bad).getByRole('button', { name: 'Review before saving' }));
    expect(screen.queryByText('Personal best')).toBeNull();
    expect(within(bad).getByText(/Attempt 1:/).textContent).toMatch(/310 cm.*Best valid attempt/);
    expect((within(bad).getByRole('button', { name: /Save to account/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(bad).getByRole('button', { name: 'Confirm and add to draft' }));
    expect(screen.getByText('Baseline — nothing to compare with yet')).toBeTruthy();
    expect(screen.getByText(/No standing reach from the same session/)).toBeTruthy();
    fireEvent.click(within(add('standing_reach', ['234'])).getByRole('button', { name: 'Confirm and add to draft' }));
    expect(screen.getByText('Estimated jump · Approach touch').parentElement?.textContent).toMatch(/76 cm.*310 − 234 cm/);
  });
  it('shows nothing of another athlete and no add action without write access', () => {
    render(<MeasurePanel athleteId="a2" userId="u1" canWrite={false} />);
    expect(screen.queryByRole('button', { name: 'Add result' })).toBeNull();
    expect(screen.queryByText(/76 cm/)).toBeNull();
    expect(screen.getByText(/No measurements yet/)).toBeTruthy();
  });
});

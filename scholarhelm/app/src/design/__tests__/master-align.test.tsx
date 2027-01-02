// Master fix Checkpoint 2 (owner, Saturday 2 January 2027): the pieces behind the header names that never cut off
// and the quick actions that sit in the middle.
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Users, UserPlus, Wallet, Megaphone } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { schoolNameForms } from '../FitText';
import { QuickActions } from '../bold';
import { Avatar } from '../Avatar';

describe('schoolNameForms', () => {
  it('gives the full name, then without School, then without High, Primary and Infant and the like', () => {
    expect(schoolNameForms('Little London High')).toEqual(['Little London High', 'Little London']);
    expect(schoolNameForms("Manning's School")).toEqual(["Manning's School", "Manning's"]);
    expect(schoolNameForms('Grange Hill High School')).toEqual(['Grange Hill High School', 'Grange Hill High', 'Grange Hill']);
    expect(schoolNameForms('Chantilly Primary and Infant')).toEqual(['Chantilly Primary and Infant', 'Chantilly']);
    expect(schoolNameForms('Munro College')).toEqual(['Munro College']);
  });
});

describe('QuickActions', () => {
  const item = (label: string, icon: typeof Users) => ({ to: '/people', label, icon });
  it('centres three buttons in the middle of the screen', () => {
    const { container } = render(<MemoryRouter><QuickActions items={[item('Invite', UserPlus), item('Notices', Megaphone), item('Fees', Wallet)]} /></MemoryRouter>);
    const nav = container.querySelector('[data-quick-actions]')!;
    expect(nav.className).toContain('justify-center');
    expect(nav.className).not.toContain('grid-cols-4');
  });
  it('keeps the even four-column grid for four', () => {
    const { container } = render(<MemoryRouter><QuickActions items={[item('Invite', UserPlus), item('Classes', Users), item('Notices', Megaphone), item('Fees', Wallet)]} /></MemoryRouter>);
    expect(container.querySelector('[data-quick-actions]')!.className).toContain('grid-cols-4');
  });
});

describe('Avatar', () => {
  it('draws the letters even where no canvas can measure them (no offset, no error)', () => {
    const { container } = render(<Avatar initials="SW" size={36} tone="accent" ring />);
    expect(container.querySelector('.sh-avatar-txt')!.textContent).toBe('SW');
  });
});

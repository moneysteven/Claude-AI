// Display and data-saver choices, kept on this phone only.
import { useState } from 'react';
import { Card, PageHeader, Toggle } from '../../design/v2';
import { applyPrefs, loadPrefs, savePrefs, type DisplayPrefs } from '../../lib/prefs';

export default function Settings() {
  const [prefs, setPrefs] = useState<DisplayPrefs>(loadPrefs);
  const change = (patch: Partial<DisplayPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
    applyPrefs(next);
  };
  return (
    <>
      <PageHeader title="Display and data saver" subtitle="These choices are saved on this phone or computer only." />
      <Card>
        <div className="divide-y divide-rule">
          <Toggle label="Larger text" help="Makes all writing about a quarter bigger." checked={prefs.largeText} onChange={(v) => change({ largeText: v })} />
          <Toggle label="High contrast" help="Stronger colours and borders, easier to read in bright sun." checked={prefs.highContrast} onChange={(v) => change({ highContrast: v })} />
          <Toggle label="Data saver" help="Does not load photos until you tap them, and checks for updates less often." checked={prefs.lite} onChange={(v) => change({ lite: v })} />
        </div>
      </Card>
    </>
  );
}

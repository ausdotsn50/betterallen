import { useState } from 'react';
import { Banner } from '@bettergov/kapwa/banner';

/**
 * Banner dismiss is the one client-interactive Banner usage, so it is
 * an Island; static Banners render to HTML with no JavaScript.
 */
export default function DismissibleBannerDemo({ testId }: { testId: string }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div data-testid={testId}>
      <Banner
        type="warning"
        title="Dismissible banner"
        description="This banner is interactive: dismissing it is Island-only behaviour."
        icon
        onDismiss={() => setDismissed(true)}
      />
    </div>
  );
}

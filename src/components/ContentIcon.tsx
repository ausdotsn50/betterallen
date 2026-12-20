import { CircleHelp, icons } from 'lucide-react';

/**
 * Server-rendered Lucide icon by canonical name (the names validated
 * in category/listing content). Rendered statically inside Astro
 * pages — no hydration, no client JS. Unknown names cannot occur
 * (the content layer rejects them at build time); CircleHelp is a
 * defensive fallback only.
 */
export default function ContentIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = icons[name as keyof typeof icons] ?? CircleHelp;
  return <Icon className={className} aria-hidden="true" />;
}

import type { ComponentProps } from 'react';
import {
  Card as KapwaCard,
  CardContent as KapwaCardContent,
} from '@bettergov/kapwa/card';

/**
 * The kapwa Card, without its fixed screen reader labels: kapwa 1.4
 * names every card "Service card" and its content "Service details",
 * also for an official or a beach. Pages import the Card from here,
 * never from kapwa (src/styles/design-system.test.ts).
 */
const noLabel = { role: undefined, 'aria-label': undefined };

export function Card(props: ComponentProps<typeof KapwaCard>) {
  return <KapwaCard {...noLabel} {...props} />;
}

export function CardContent(props: ComponentProps<typeof KapwaCardContent>) {
  return <KapwaCardContent {...noLabel} {...props} />;
}

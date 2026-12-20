import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind class merge (used by the retained shadcn carousel). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

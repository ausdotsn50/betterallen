/** `0966 185 3693` or `0968-549-5394` as a link that every phone can dial. */
export const phoneHref = (number: string) =>
  `tel:${number.replace(/[^\d+]/g, '')}`;

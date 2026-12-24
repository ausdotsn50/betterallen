/**
 * Weekly check of Allen's eLGU site (`.github/workflows/elgu-check.yml`).
 *
 * Compares the active services on the site with `src/config/elgu.ts`.
 * Prints a report in Markdown and exits with 1 when something differs
 * or the site does not answer. It is not part of the build, so an eLGU
 * outage never blocks a deploy.
 *
 * Usage: node scripts/check-elgu.ts
 */
import { elgu } from '../src/config/elgu.ts';

type Services = Record<string, string[]>;

const isActive = (item: { is_active?: unknown }) =>
  Number(item.is_active) === 1;

/** Active services in the answer of the eLGU site. Throws on a new format. */
export function activeServices(answer: unknown): Services {
  const modules = (answer as { data?: unknown } | null)?.data;
  if (!Array.isArray(modules)) throw new Error('the list has a new format');
  const services: Services = {};
  for (const { attributes } of modules) {
    if (
      typeof attributes?.name !== 'string' ||
      !Array.isArray(attributes.application_statuses)
    ) {
      throw new Error('the list has a new format');
    }
    if (!isActive(attributes) || Number(attributes.is_coming_soon) === 1) {
      continue;
    }
    services[attributes.name] = attributes.application_statuses
      .filter(isActive)
      .map((type: { name: string }) => type.name);
  }
  return services;
}

/** One line for each difference between our list and the site. */
export function findChanges(expected: Services, actual: Services): string[] {
  const changes: string[] = [];
  for (const [name, types] of Object.entries(expected)) {
    if (!actual[name]) {
      changes.push(`The service ${name} is not active on the site.`);
      continue;
    }
    for (const type of types.filter(t => !actual[name].includes(t))) {
      changes.push(`${name} does not offer ${type} now.`);
    }
    for (const type of actual[name].filter(t => !types.includes(t))) {
      changes.push(`${name} offers a new type: ${type}.`);
    }
  }
  for (const name of Object.keys(actual).filter(n => !expected[n])) {
    changes.push(`The site has a new active service: ${name}.`);
  }
  return changes;
}

/** Try three times, because one failed request does not prove an outage. */
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) return response;
      throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 2_000));
    }
  }
}

async function main() {
  const reason = (error: unknown) =>
    error instanceof Error ? error.message : String(error);
  const [home, services] = await Promise.all([
    get(elgu.url).then(
      () => [],
      error => [`The home page does not open (${reason(error)}).`]
    ),
    get(elgu.servicesUrl)
      .then(response => response.json())
      .then(answer => findChanges(elgu.services, activeServices(answer)))
      .catch(error => [`I cannot read the service list (${reason(error)}).`]),
  ]);
  const changes = [...home, ...services];
  if (changes.length === 0) {
    console.log('eLGU check: OK');
    return;
  }
  console.log(`The weekly check of ${elgu.url} found a difference:

${changes.map(change => `- ${change}`).join('\n')}

Open the site by hand first, because it can also block automated checks.
If a service changed, update \`src/config/elgu.ts\` and the "Apply Online"
rows in \`content/services/\` (see \`CONTENT-GUIDE.md\`).`);
  process.exitCode = 1;
}

if (import.meta.main) await main();

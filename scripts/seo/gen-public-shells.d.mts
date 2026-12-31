export interface PublicPageEntry {
  path: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  bullets?: string[];
}

export function shellReadableContent(page: PublicPageEntry, pages?: PublicPageEntry[]): string;

export function buildPublicShell(
  indexHtml: string,
  page: PublicPageEntry,
  pages?: PublicPageEntry[],
): string;

export function writePublicShells(options: {
  indexHtml: string;
  outDir: string;
  pages?: PublicPageEntry[];
}): string[];

import type { EvidenceItem, SourceType } from '../../shared/schemas.js';
import type { GroundedSearchResult, PlannedQuery } from '../providers/types.js';

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ref',
]);

/**
 * Normalizes and deduplicates search queries while enforcing a hard query budget.
 */
export function deduplicateQueries(
  candidates: PlannedQuery[],
  alreadyExecuted: Set<string>,
  maxBudget: number
): { accepted: PlannedQuery[]; droppedCount: number } {
  const accepted: PlannedQuery[] = [];
  let droppedCount = 0;

  for (const item of candidates) {
    const normalized = item.query.trim().toLowerCase().replace(/\s+/g, ' ');
    if (normalized.length < 4 || alreadyExecuted.has(normalized)) {
      droppedCount += 1;
      continue;
    }
    if (accepted.length >= maxBudget) {
      droppedCount += 1;
      continue;
    }
    alreadyExecuted.add(normalized);
    accepted.push({
      query: item.query.trim().replace(/\s+/g, ' '),
      theme: item.theme.trim() || 'General Research',
      rationale: item.rationale.trim() || 'Targeted engineering verification.',
    });
  }

  return { accepted, droppedCount };
}

/**
 * Parses and canonicalizes HTTP(S) URLs, stripping tracking parameters and rejecting unsafe schemes.
 */
export function canonicalizeUrl(rawUri: string | undefined): { url: string; domain: string } | null {
  if (!rawUri || typeof rawUri !== 'string') return null;
  const trimmed = rawUri.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  // Strip tracking query parameters and hash fragment for clean deduplication
  for (const key of Array.from(parsed.searchParams.keys())) {
    if (TRACKING_PARAMS.has(key.toLowerCase())) {
      parsed.searchParams.delete(key);
    }
  }
  parsed.hash = '';

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1') {
    return null;
  }

  let normalizedHref = parsed.toString();
  if (normalizedHref.endsWith('/') && parsed.pathname !== '/') {
    normalizedHref = normalizedHref.slice(0, -1);
  }

  return { url: normalizedHref, domain: hostname };
}

/**
 * Classifies a source domain into an auditable evidence category.
 */
export function classifySourceType(domain: string): SourceType {
  const host = domain.toLowerCase();
  if (
    host.endsWith('.gov') ||
    host === 'ai.google.dev' ||
    host === 'cloud.google.com' ||
    host === 'firebase.google.com' ||
    host === 'developers.google.com' ||
    host === 'developer.mozilla.org' ||
    host === 'react.dev' ||
    host === 'nodejs.org' ||
    host === 'typescriptlang.org' ||
    host === 'expressjs.com' ||
    host.startsWith('docs.')
  ) {
    return 'Official Docs';
  }
  if (
    host === 'w3.org' ||
    host === 'owasp.org' ||
    host === 'ietf.org' ||
    host === 'datatracker.ietf.org' ||
    host === 'iso.org' ||
    host === 'csrc.nist.gov'
  ) {
    return 'Standard';
  }
  if (
    host.endsWith('.edu') ||
    host === 'arxiv.org' ||
    host === 'dl.acm.org' ||
    host === 'ieeexplore.ieee.org' ||
    host === 'pubmed.ncbi.nlm.nih.gov'
  ) {
    return 'Research';
  }
  if (
    host.includes('blog') ||
    host === 'medium.com' ||
    host === 'dev.to' ||
    host === 'vercel.com' ||
    host === 'cloudflare.com'
  ) {
    return 'Vendor Blog';
  }
  return 'Community';
}

function deriveFallbackTitle(url: string, domain: string, theme: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const tail = segments[segments.length - 1];
    if (tail && tail.length > 2) {
      const readable = decodeURIComponent(tail)
        .replace(/[-_]+/g, ' ')
        .replace(/\.(html|htm|md|pdf)$/i, '')
        .trim();
      if (readable.length >= 3) {
        return `${readable.charAt(0).toUpperCase()}${readable.slice(1)} (${domain})`;
      }
    }
  } catch {
    // Fallback below
  }
  return `${theme} Reference — ${domain}`;
}

/**
 * Normalizes grounded search outputs into deduplicated, auditable EvidenceItem records.
 * Handles absent grounding metadata, malformed URIs, missing titles, and cross-pass duplicates.
 */
export function normalizeEvidence(
  searchResults: GroundedSearchResult[],
  existingEvidence: EvidenceItem[] = [],
  nowIso: string = new Date().toISOString()
): { merged: EvidenceItem[]; addedCount: number; droppedMalformedCount: number } {
  const seenUrls = new Set(existingEvidence.map((item) => item.url));
  const merged = [...existingEvidence];
  let addedCount = 0;
  let droppedMalformedCount = 0;

  for (const result of searchResults) {
    const citations = Array.isArray(result.rawCitations) ? result.rawCitations : [];

    for (const citation of citations) {
      const canonical = canonicalizeUrl(citation?.uri);
      if (!canonical) {
        droppedMalformedCount += 1;
        continue;
      }
      if (seenUrls.has(canonical.url)) {
        continue;
      }

      seenUrls.add(canonical.url);
      const sourceType = classifySourceType(canonical.domain);
      const cleanTitle =
        typeof citation.title === 'string' && citation.title.trim().length >= 3
          ? citation.title.trim().slice(0, 180)
          : deriveFallbackTitle(canonical.url, canonical.domain, result.theme);

      const isCommunity = sourceType === 'Community';
      const item: EvidenceItem = {
        id: `ev-${merged.length + 1}`,
        title: cleanTitle,
        url: canonical.url,
        domain: canonical.domain,
        sourceType,
        finding: result.keyFinding.slice(0, 500),
        relevance: `Retrieved for "${result.theme}" research track.`,
        supportedDecision: result.supportedDecision.slice(0, 260),
        retrievedAt: nowIso,
        queryTheme: result.theme,
        statusFlag: isCommunity ? 'caution' : 'verified',
        flagNote: isCommunity
          ? 'Community source — corroborate critical architecture claims with official documentation.'
          : undefined,
      };

      merged.push(item);
      addedCount += 1;
    }
  }

  return { merged, addedCount, droppedMalformedCount };
}

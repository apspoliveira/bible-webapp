import { type ChainResult, type Priority, type Testament } from '@/lib/thompson-chain';
import { routeForLegacyHref } from '@/lib/routes';

export interface Run {
  startRef: string;
  result: ChainResult;
  depth: number;
  limit: number;
  testament: Testament;
  priority: Priority;
  bookCount: number;
}

export function legacyLink(href: string) {
  return routeForLegacyHref(href) ?? '/';
}

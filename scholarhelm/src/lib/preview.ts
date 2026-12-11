import { createContext } from 'preact';
import { useContext, useId } from 'preact/hooks';

/**
 * True when a screen is drawn inside the design page, next to its mockup.
 * Screens then render plain regions instead of page landmarks (<main>, <nav>),
 * so the design page keeps a single main landmark.
 */
export const PreviewContext = createContext(false);

export const useInPreview = () => useContext(PreviewContext);

/** A DOM id that stays unique when the same screen is drawn twice on one page. */
export function useUid(name: string): string {
  return `${name}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

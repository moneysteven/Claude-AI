/**
 * Status text colours for Today. The light values are the tokens (text-success-ink, text-warning);
 * the dark values are the same lighter tones the shared ui uses on navy (Badge/OwnerFill/Toast), kept
 * here in ONE place until tokens.css gets theme-aware status variables (see SHARED CHANGES in the report).
 */
export const TONE = {
  success: "text-success-ink dark:text-[#5BC48A]",
  warning: "text-warning dark:text-[#F0B44C]"
} as const;

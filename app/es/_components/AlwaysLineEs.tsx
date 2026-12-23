import { es } from "@/lib/i18n/es";

/**
 * The line that never goes away (expert feedback, Dec 22): serious infections can happen on ANY day, so no marking
 * and no empty day may read as safe. Shown on the plan, a day, the print sheet and the helper view.
 */
export function AlwaysLineEs({ className = "card always-line" }: { className?: string }) {
  return <p className={className} role="note" data-testid="always-line-es"><b>{es["always-line"]}</b></p>;
}

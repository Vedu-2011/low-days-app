import { en } from "@/lib/i18n/en";

/** The line that is on every plan view: no day is a safe day. Same words in the reminders and the printout. Spanish twin: app/es/_components/AlwaysLineEs.tsx. */
export function AlwaysLine({ className = "card always-line" }: { className?: string }) {
  return <p className={className} role="note" data-testid="always-line"><b>{en["always-line"]}</b></p>;
}

"use client";
import { ErrorPage } from "@/components/ErrorPage";

/** Friendly page for any crash below the Spanish layout. */
export default function ErrorEs({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorPage lang="es" reset={reset} />;
}

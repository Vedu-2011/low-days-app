"use client";
import { ErrorPage } from "@/components/ErrorPage";

/** Friendly page for any crash below the layout (REVIEW-R3 L6). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorPage lang="en" reset={reset} />;
}

import Link from "next/link";
import { ui } from "@/lib/i18n/ui";

/** A link that is wrong, turned off or past its 30 days. Real 404 status, plain words, a way out. */
export default function SharedPlanNotFound() {
  return (
    <>
      <h1>{ui.share.notFound}</h1>
      <p>{ui.share.expired}</p>
      <p><Link className="btn primary" href="/">{ui.notFound.button}</Link></p>
    </>
  );
}

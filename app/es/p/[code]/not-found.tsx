import Link from "next/link";
import { uiEs } from "../../_lib/strings";

/** A link that is wrong, turned off or past its 30 days. Real 404 status, plain words, a way out. */
export default function SharedPlanNotFoundEs() {
  return (
    <>
      <h1>{uiEs.share.notFound}</h1>
      <p>{uiEs.share.expired}</p>
      <p><Link className="btn primary" href="/es">{uiEs.notFound.button}</Link></p>
    </>
  );
}

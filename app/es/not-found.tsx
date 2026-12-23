import Link from "next/link";
import { uiEs } from "./_lib/strings";

export default function NotFoundEs() {
  return (<><h1>{uiEs.notFound.title}</h1><p><Link className="btn primary" href="/es">{uiEs.notFound.button}</Link></p></>);
}

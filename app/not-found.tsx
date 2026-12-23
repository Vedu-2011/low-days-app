import Link from "next/link";
import { ui } from "@/lib/i18n/ui";

export default function NotFound() {
  return (<><h1>{ui.notFound.title}</h1><p><Link className="btn primary" href="/">{ui.notFound.button}</Link></p></>);
}

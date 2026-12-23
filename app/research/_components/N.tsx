import { num } from "../_lib/numbers";

/** A number on the page. It prints exactly the `display` text from numbers.json, so a test can compare them. */
export function N({ id }: { id: string }) {
  return <span data-n={id}>{num(id).display}</span>;
}

/** "48–61%" from <id>.lo and <id>.hi (the hi display carries the unit). */
export function Range({ id }: { id: string }) {
  return <><N id={`${id}.lo`} />–<N id={`${id}.hi`} /></>;
}

/** "54% (48–61%)" */
export function WithRange({ id }: { id: string }) {
  return <span style={{ whiteSpace: "nowrap" }}><N id={id} /> (<Range id={id} />)</span>;
}

/** Five digits, or ZIP+4 ("94539-1234"), with a stray full stop or bracket after it from typing. */
const ZIP_TYPED = /^(\d{5})(?:-\d{4})?[.)]*$/;

/** A ZIP that came off a photo or pasted text is untrusted: keep the five digits if that is what it is, else null. */
export function cleanZip(zip: string | null | undefined): string | null {
  return ZIP_TYPED.exec(zip?.trim() ?? "")?.[1] ?? null;
}

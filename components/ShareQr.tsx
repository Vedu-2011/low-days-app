"use client";
import { QRCodeSVG } from "qrcode.react";
import { shareCopy, type Lang } from "./share/copy";

/** The same link as a QR code, so someone next to you can scan it. Loaded only on /share. */
export default function ShareQr({ url, lang = "en" }: { url: string; lang?: Lang }) {
  return (
    <div className="qr">
      <QRCodeSVG value={url} size={176} marginSize={2} level="L" title={shareCopy(lang).qrAlt} />
    </div>
  );
}

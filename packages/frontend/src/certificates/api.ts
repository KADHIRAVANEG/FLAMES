import { apiFetch, readApiJson } from "../api/http";
import type {
  CertificateDetails,
  CertificateTemplate,
  CertificateVendor,
} from "@fortisim/engine";
export interface CertificateResult {
  eligible: boolean;
  issued: boolean;
  completed?: number;
  verified?: number;
  required?: number;
  remaining?: number;
  needsRollNumber?: boolean;
  details?: CertificateDetails;
  template?: CertificateTemplate;
  svg?: string;
}
export async function certificateRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await apiFetch("/api/certificates" + path, {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  const data = await readApiJson(response);
  if (!response.ok)
    throw new Error(data.error || "Certificate request failed. Try again.");
  return data;
}
export function downloadSvg(
  vendor: CertificateVendor,
  result: CertificateResult,
) {
  if (!result.issued || !result.svg || !result.details)
    throw new Error("Issue the certificate before downloading.");
  const url = URL.createObjectURL(
    new Blob([result.svg], { type: "image/svg+xml" }),
  );
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = `FLAMES-${vendor}-${result.details.id}.svg`;
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
export async function downloadPdf(
  vendor: CertificateVendor,
  result: CertificateResult,
) {
  if (!result.issued || !result.svg || !result.details)
    throw new Error("Issue the certificate before downloading.");
  const url = URL.createObjectURL(
    new Blob([result.svg], { type: "image/svg+xml" }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 2000;
    canvas.height = 1400;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error(
        "PDF rendering is unavailable. Download the SVG instead.",
      );
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "pt",
      format: [1000, 700],
    });
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 1000, 700);
    pdf.setProperties({
      title: "FLAMES internal college completion record",
      subject: "Not an approved certificate; not for placements.",
    });
    pdf.save(`FLAMES-${vendor}-${result.details.id}.pdf`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

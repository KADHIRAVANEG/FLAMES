import { afterEach, describe, it, expect, vi } from "vitest";
import {
  downloadPdf,
  downloadSvg,
  type CertificateResult,
} from "../src/certificates/api";
const result: CertificateResult = {
  eligible: true,
  issued: true,
  svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
  details: {
    id: "FL-1",
    name: "Student",
    rollNumber: "R1",
    vendor: "fortigate",
    issuedAt: "2026-12-15",
  },
};
const addImage = vi.fn(),
  save = vi.fn(),
  properties = vi.fn();
vi.mock("jspdf", () => ({
  jsPDF: class {
    addImage = addImage;
    save = save;
    setProperties = properties;
  },
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
describe("certificate download", () => {
  it("creates a PDF from the issued layout and releases its object URL", async () => {
    const revoke = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: () => "blob:certificate",
      revokeObjectURL: revoke,
    });
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode = async () => {};
      },
    );
    const drawImage = vi.fn();
    vi.stubGlobal("document", {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({ drawImage }),
        toDataURL: () => "data:image/png;base64,AA==",
      }),
    });
    await downloadPdf("fortigate", result);
    expect(drawImage).toHaveBeenCalled();
    expect(addImage).toHaveBeenCalledWith(
      "data:image/png;base64,AA==",
      "PNG",
      0,
      0,
      1000,
      700,
    );
    expect(save).toHaveBeenCalledWith("FLAMES-fortigate-FL-1.pdf");
    expect(revoke).toHaveBeenCalledWith("blob:certificate");
  });
  it("cleans up after image decode failure and does not claim download success", async () => {
    const revoke = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: () => "blob:bad",
      revokeObjectURL: revoke,
    });
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode = async () => {
          throw new Error("Bad image");
        };
      },
    );
    await expect(downloadPdf("fortigate", result)).rejects.toThrow("Bad image");
    expect(revoke).toHaveBeenCalledWith("blob:bad");
    expect(save).not.toHaveBeenCalled();
  });
  it("refuses to download an unissued record", async () => {
    await expect(
      downloadPdf("fortigate", { eligible: false, issued: false }),
    ).rejects.toThrow("Issue");
    expect(() =>
      downloadSvg("fortigate", { eligible: false, issued: false }),
    ).toThrow("Issue");
  });
});

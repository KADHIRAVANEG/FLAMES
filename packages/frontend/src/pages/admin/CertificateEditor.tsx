import { IssuedCertificates } from "./IssuedCertificates";
import { useEffect, useState } from "react";
import {
  CERTIFICATE_NOTE,
  DEFAULT_CERTIFICATE_TEMPLATE,
  validateCertificateTemplate,
  type CertificateTemplate,
  type CertificateVendor,
  type CertificateField,
} from "@fortisim/engine";
import { apiFetch, readApiJson } from "../../api/http";
import { CertificatePreview } from "../../components/certificates/CertificatePreview";
async function request(path: string, method = "GET", body?: unknown) {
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
    throw new Error(data.error || "Certificate settings unavailable.");
  return data;
}
export function CertificateEditor() {
  const [vendor, setVendor] = useState<CertificateVendor>("fortigate");
  const [templates, setTemplates] = useState<Record<
    CertificateVendor,
    CertificateTemplate
  > | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [email, setEmail] = useState("");
  const [roll, setRoll] = useState("");
  useEffect(() => {
    let active = true;
    request("/admin/templates")
      .then((value) => {
        if (active) setTemplates(value);
      })
      .catch((error) => {
        if (active) setStatus(error.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const t = templates?.[vendor];
  const update = (patch: Partial<CertificateTemplate>) => {
    if (templates && t) {
      setTemplates({ ...templates, [vendor]: { ...t, ...patch } });
      setStatus("Unsaved certificate changes.");
    }
  };
  async function action(operation: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await operation();
      setStatus(message);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="card mb-6">
      <summary className="cursor-pointer p-5 font-semibold">
        Completion certificates
      </summary>
      <div className="border-t border-line p-5 space-y-5">
        <p className="text-sm text-muted">
          One internal completion record per vendor after every required task.
          The roll number comes from Academy, or staff for local accounts.
        </p>
        <p className="text-xs text-muted">{CERTIFICATE_NOTE}</p>
        <p
          role="status"
          aria-label="Certificate editor status"
          className="text-sm"
        >
          {status}
        </p>
        {!t && (
          <button
            className="btn-secondary"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Retry certificate settings
          </button>
        )}
        {t && (
          <>
            <label className="block field-label">
              Certificate vendor
              <select
                aria-label="Certificate vendor"
                className="input mt-2"
                value={vendor}
                onChange={(e) => setVendor(e.target.value as CertificateVendor)}
              >
                <option value="fortigate">FortiGate</option>
                <option value="paloalto">Palo Alto</option>
              </select>
            </label>
            <div className="grid lg:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)] gap-6">
              <fieldset disabled={busy} className="space-y-4 min-w-0">
                <legend className="font-semibold mb-3">Design</legend>
                {(["organization", "title"] as const).map((key) => (
                  <label className="block field-label" key={key}>
                    {key === "organization"
                      ? "Organization"
                      : "Certificate title"}
                    <input
                      className="input mt-2"
                      maxLength={80}
                      value={t[key]}
                      onChange={(e) => update({ [key]: e.target.value })}
                    />
                  </label>
                ))}
                {(["accent", "textColor", "backgroundColor"] as const).map(
                  (key) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      {key === "accent"
                        ? "Accent color"
                        : key === "textColor"
                          ? "Text color"
                          : "Paper color"}
                      <input
                        aria-label={
                          key === "accent"
                            ? "Certificate accent color"
                            : key === "textColor"
                              ? "Certificate text color"
                              : "Certificate paper color"
                        }
                        type="color"
                        value={t[key]}
                        onChange={(e) => update({ [key]: e.target.value })}
                      />
                    </label>
                  ),
                )}
                <label className="block field-label">
                  Layout
                  <select
                    aria-label="Layout"
                    className="input mt-2"
                    value={t.layout}
                    onChange={(e) =>
                      update({
                        layout: e.target.value as CertificateTemplate["layout"],
                      })
                    }
                  >
                    <option value="formal">FLAMES formal · default</option>
                    <option value="classic">Classic frame</option>
                    <option value="modern">Side accent</option>
                    <option value="custom">Custom layout</option>
                  </select>
                </label>
                <label className="block field-label">
                  Your background layout (PNG, JPEG, WebP, up to 90 KB)
                  <input
                    className="mt-2 block max-w-full text-sm"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 90 * 1024) {
                        setStatus("Choose an image up to 90 KB.");
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          update({
                            backgroundImage: validateCertificateTemplate({
                              ...t,
                              backgroundImage: String(reader.result),
                            }).backgroundImage,
                            layout: "custom",
                          });
                        } catch (error) {
                          setStatus((error as Error).message);
                        }
                      };
                      reader.onerror = () =>
                        setStatus("Image could not be read.");
                      reader.readAsDataURL(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {t.backgroundImage && (
                  <button
                    className="btn-secondary btn-sm"
                    onClick={() => update({ backgroundImage: "" })}
                  >
                    Remove background
                  </button>
                )}
                <details>
                  <summary className="text-sm cursor-pointer">
                    Text positions and sizes
                  </summary>
                  <p className="my-2 text-xs text-muted">
                    Canvas 1000 × 700. The footer note is fixed.
                  </p>
                  {(Object.keys(t.positions) as CertificateField[]).map(
                    (field) => (
                      <fieldset key={field} className="my-3">
                        <legend className="text-sm">{field}</legend>
                        <div className="grid grid-cols-3 gap-2">
                          {(["x", "y", "size"] as const).map((axis) => (
                            <label key={axis} className="text-xs">
                              {axis}
                              <input
                                className="input"
                                aria-label={`${field} ${axis}`}
                                type="number"
                                value={t.positions[field][axis]}
                                min={
                                  axis === "size" ? 12 : axis === "x" ? 100 : 60
                                }
                                max={
                                  axis === "size"
                                    ? 48
                                    : axis === "x"
                                      ? 900
                                      : 560
                                }
                                onChange={(e) =>
                                  update({
                                    positions: {
                                      ...t.positions,
                                      [field]: {
                                        ...t.positions[field],
                                        [axis]: Number(e.target.value),
                                      },
                                    },
                                  })
                                }
                              />
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    ),
                  )}
                </details>
                <button
                  className="btn-secondary btn-sm"
                  onClick={() =>
                    update(structuredClone(DEFAULT_CERTIFICATE_TEMPLATE))
                  }
                >
                  Reset design
                </button>
                <button
                  className="btn-primary"
                  onClick={() =>
                    action(
                      async () =>
                        request(
                          "/admin/templates/" + vendor,
                          "PUT",
                          validateCertificateTemplate(t),
                        ),
                      "Certificate design saved. Existing issued certificates retain their original design.",
                    )
                  }
                >
                  Save certificate design
                </button>
              </fieldset>
              <div className="min-w-0">
                <h3 className="font-semibold mb-3">Live preview</h3>
                <CertificatePreview
                  template={t}
                  details={{
                    id: "PREVIEW",
                    name: "Student name",
                    rollNumber: "COLLEGE-001",
                    vendor,
                    issuedAt: new Date().toISOString(),
                  }}
                />
                <p className="text-xs text-muted mt-3">
                  Preview only. Student downloads use the name, roll number,
                  date, and ID recorded at issue time.
                </p>
              </div>
            </div>
          </>
        )}
        <fieldset disabled={busy} className="border-t border-line pt-5">
          <legend className="font-semibold">Local student roll number</legend>
          <p className="text-sm text-muted my-2">
            For Academy accounts, update the Academy profile instead.
          </p>
          <div className="flex flex-wrap gap-3">
            <label className="field-label">
              Student email
              <input
                className="input mt-2"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field-label">
              Roll number
              <input
                className="input mt-2"
                maxLength={64}
                value={roll}
                onChange={(e) => setRoll(e.target.value)}
              />
            </label>
            <button
              className="btn-secondary self-end"
              onClick={() =>
                action(
                  () =>
                    request("/admin/roll-number", "PUT", {
                      email,
                      rollNumber: roll,
                    }),
                  "Student roll number saved.",
                )
              }
            >
              Save roll number
            </button>
          </div>
        </fieldset>
        <IssuedCertificates />
      </div>
    </details>
  );
}

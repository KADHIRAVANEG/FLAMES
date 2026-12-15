import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CERTIFICATE_NOTE, type CertificateVendor } from "@fortisim/engine";
import { useAccount } from "../hooks/useAccount";
import { SiteLayout } from "../components/shell/SiteLayout";
import { CertificatePreview } from "../components/certificates/CertificatePreview";
import {
  certificateRequest,
  downloadPdf,
  downloadSvg,
  type CertificateResult,
} from "../certificates/api";
const vendors = ["fortigate", "paloalto"] as const;
export function CertificatesPage() {
  const { user, loading } = useAccount();
  const [results, setResults] = useState<
    Partial<Record<CertificateVendor, CertificateResult>>
  >({});
  const [errors, setErrors] = useState<
    Partial<Record<CertificateVendor, string>>
  >({});
  const [busy, setBusy] = useState<CertificateVendor | null>(null);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    setResults({});
    setErrors({});
    setBusy(null);
    if (user)
      for (const vendor of vendors) {
        void certificateRequest<CertificateResult>("/" + vendor)
          .then((result) => {
            if (current === generation.current)
              setResults((previous) => ({ ...previous, [vendor]: result }));
          })
          .catch((error) => {
            if (current === generation.current)
              setErrors((previous) => ({
                ...previous,
                [vendor]: error.message,
              }));
          });
      }
    return () => {
      generation.current++;
    };
  }, [user, attempt]);
  async function perform(
    vendor: CertificateVendor,
    operation: () => Promise<void>,
  ) {
    const current = generation.current;
    setBusy(vendor);
    setErrors((previous) => ({ ...previous, [vendor]: undefined }));
    try {
      await operation();
    } catch (error) {
      if (current === generation.current)
        setErrors((previous) => ({
          ...previous,
          [vendor]:
            error instanceof Error
              ? error.message
              : "Certificate action failed.",
        }));
    } finally {
      if (current === generation.current) setBusy(null);
    }
  }
  async function issue(vendor: CertificateVendor) {
    const current = generation.current;
    const result = await certificateRequest<CertificateResult>(
      "/" + vendor,
      "POST",
      {},
    );
    if (current === generation.current)
      setResults((previous) => ({ ...previous, [vendor]: result }));
  }
  return (
    <SiteLayout wide>
      <h1 className="text-3xl font-semibold">Your completion certificates</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Complete every required task in a vendor course and have your roll
        number added by staff. Then issue your internal college completion
        record here.
      </p>
      <p className="mt-3 text-xs text-muted">{CERTIFICATE_NOTE}</p>
      {loading ? (
        <p role="status" className="mt-6">
          Checking your account…
        </p>
      ) : !user ? (
        <Link className="btn-primary mt-6" to="/account">
          Sign in to view certificates
        </Link>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6 mt-8">
          {vendors.map((vendor) => {
            const result = results[vendor];
            const title = vendor === "fortigate" ? "FortiGate" : "Palo Alto";
            return (
              <section key={vendor} className="card p-5 min-w-0">
                <h2 className="text-xl font-semibold mb-4">{title}</h2>
                {errors[vendor] && (
                  <p role="alert" className="mb-4 text-danger">
                    {errors[vendor]}{" "}
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => setAttempt((value) => value + 1)}
                    >
                      Retry certificates
                    </button>
                  </p>
                )}
                {!result ? (
                  !errors[vendor] && <p role="status">Checking completion…</p>
                ) : result.issued && result.template && result.details ? (
                  <>
                    <CertificatePreview
                      template={result.template}
                      details={result.details}
                    />
                    <div className="flex flex-wrap gap-3 mt-5">
                      <button
                        disabled={!!busy}
                        className="btn-primary"
                        onClick={() =>
                          void perform(vendor, () =>
                            downloadPdf(vendor, result),
                          )
                        }
                      >
                        Download {title} certificate (PDF)
                      </button>
                      <button
                        disabled={!!busy}
                        className="btn-secondary"
                        onClick={() =>
                          void perform(vendor, async () =>
                            downloadSvg(vendor, result),
                          )
                        }
                      >
                        Download SVG
                      </button>
                    </div>
                    <p className="text-xs text-muted mt-3">
                      {CERTIFICATE_NOTE}
                    </p>
                  </>
                ) : result.eligible ? (
                  <>
                    <p>
                      Every required task has verified completion. Your
                      certificate is ready to issue.
                    </p>
                    <button
                      disabled={!!busy}
                      className="btn-primary mt-5"
                      onClick={() => void perform(vendor, () => issue(vendor))}
                    >
                      Issue {title} certificate
                    </button>
                  </>
                ) : (
                  <>
                    <p>
                      {result.completed} of {result.required} required tasks
                      completed.
                    </p>
                    <p className="text-sm text-muted mt-2">
                      {result.verified} have a saved server check. Recheck older
                      completed tasks to qualify for a new certificate.
                    </p>
                    {result.needsRollNumber && (
                      <p className="mt-3 text-sm text-muted">
                        Ask staff to add your roll number to your student
                        profile.
                      </p>
                    )}
                    <Link className="btn-secondary mt-5" to={"/" + vendor}>
                      Continue course
                    </Link>
                  </>
                )}
                {busy === vendor && (
                  <p role="status" className="mt-3 text-sm text-muted">
                    Preparing certificate…
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </SiteLayout>
  );
}

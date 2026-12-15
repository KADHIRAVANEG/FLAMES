import { useEffect, useState } from "react";
import type { CertificateDetails } from "@fortisim/engine";
import { certificateRequest } from "../../certificates/api";
export function IssuedCertificates() {
  const [items, setItems] = useState<CertificateDetails[]>([]);
  const [selected, setSelected] = useState<CertificateDetails | null>(null);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [roll, setRoll] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  async function search() {
    setBusy(true);
    try {
      const data = await certificateRequest<{
        certificates: CertificateDetails[];
        hasMore: boolean;
      }>("/admin/issued?search=" + encodeURIComponent(query));
      setItems(data.certificates);
      setHasMore(data.hasMore);
      setSelected(null);
      setStatus(
        data.certificates.length
          ? "Issued certificates loaded."
          : "No issued certificates found.",
      );
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void search();
  }, []);
  async function reissue() {
    if (!selected) return;
    setBusy(true);
    try {
      await certificateRequest(
        "/admin/issued/" + encodeURIComponent(selected.id) + "/reissue",
        "POST",
        { name, rollNumber: roll, reason },
      );
      setSelected(null);
      setItems((previous) =>
        previous.filter((item) => item.id !== selected.id),
      );
      setReason("");
      setStatus(
        "Replacement issued with the current design. The previous record is preserved in the private audit history.",
      );
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="border-t border-line pt-5 space-y-4"
      aria-label="Issued certificates"
    >
      <h3 className="font-semibold">Correct an issued certificate</h3>
      <p className="text-sm text-muted">
        Find the student record, enter the correction and a reason, then issue a
        replacement. This creates a new ID and preserves the previous record for
        staff audit.
      </p>
      <form
        className="flex flex-wrap gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <label className="field-label flex-1">
          Find name, roll number or certificate ID
          <input
            className="input mt-2"
            value={query}
            maxLength={100}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button disabled={busy} className="btn-secondary self-end">
          Find certificates
        </button>
      </form>
      <p role="status" className="text-sm">
        {status}
      </p>
      {hasMore && (
        <p className="text-sm text-muted">
          Showing the first 100 matches. Narrow your search for more results.
        </p>
      )}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <button
              disabled={busy}
              className="btn-secondary h-auto whitespace-normal text-left"
              onClick={() => {
                setSelected(item);
                setName(item.name);
                setRoll(item.rollNumber);
                setReason("");
              }}
            >
              {item.name} · {item.rollNumber} · {item.vendor}
            </button>
          </li>
        ))}
      </ul>
      {selected && (
        <form
          className="grid sm:grid-cols-2 gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void reissue();
          }}
        >
          <label className="field-label">
            Corrected student name
            <input
              required
              className="input mt-2"
              maxLength={160}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field-label">
            Corrected roll number
            <input
              required
              className="input mt-2"
              maxLength={64}
              value={roll}
              onChange={(event) => setRoll(event.target.value)}
            />
          </label>
          <label className="field-label sm:col-span-2">
            Reason for replacement
            <textarea
              required
              className="input mt-2"
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <p className="text-xs text-muted sm:col-span-2">
            This corrects the issued record only. Update the student profile
            separately if needed. Previously downloaded copies cannot be
            recalled.
          </p>
          <button disabled={busy} className="btn-primary justify-self-start">
            Issue replacement certificate
          </button>
        </form>
      )}
    </section>
  );
}

import { useState } from "react";
import {
  validateExerciseTopology,
  type ExerciseTopology,
  type ExerciseTopologyNode,
} from "@fortisim/engine";
import { contentId } from "../../utils/id";
import { ExerciseTopologyDiagram } from "../../components/topology/ExerciseTopologyDiagram";
export function TopologyEditor({
  topology,
  bindings,
  change,
}: {
  topology?: ExerciseTopology;
  bindings: string[];
  change: (value: ExerciseTopology | undefined) => void;
}) {
  const [error, setError] = useState("");
  const value = topology ?? { schemaVersion: 1 as const, nodes: [], links: [] };
  const patch = (id: string, key: keyof ExerciseTopologyNode, next: string) =>
    change({
      ...value,
      nodes: value.nodes.map((node) =>
        node.id === id
          ? { ...node, [key]: key === "binding" ? next || undefined : next }
          : node,
      ),
    });
  return (
    <details className="rounded-md border border-line p-4 space-y-4 min-w-0">
      <summary className="cursor-pointer font-semibold text-sm">
        Visual exercise topology
      </summary>
      <p className="text-xs leading-relaxed text-muted">
        This plan is public to students. Use labels and starter identities, not
        private grading answers. Forms provide a keyboard alternative to
        dragging.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={value.nodes.length >= 20}
          onClick={() =>
            change({
              ...value,
              nodes: [
                ...value.nodes,
                {
                  id: "node-" + contentId(),
                  label: "New endpoint",
                  kind: "host",
                  zone: "",
                  address: "",
                },
              ],
            })
          }
        >
          Add topology node
        </button>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={() => {
            change(undefined);
            setError("");
          }}
        >
          Remove topology
        </button>
      </div>
      {value.nodes.map((node, index) => (
        <fieldset
          key={node.id}
          className="rounded-md border border-line p-3 min-w-0"
        >
          <legend className="px-2 text-xs font-semibold">
            Node {index + 1}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["label", "zone", "address"] as const).map((key) => (
              <label key={key}>
                <span className="field-label">{key}</span>
                <input
                  className="input"
                  aria-label={`Topology node ${index + 1} ${key}`}
                  maxLength={key === "zone" ? 80 : 160}
                  value={node[key]}
                  onChange={(event) => patch(node.id, key, event.target.value)}
                />
              </label>
            ))}
            <label>
              <span className="field-label">Kind</span>
              <select
                className="input"
                aria-label={`Topology node ${index + 1} kind`}
                value={node.kind}
                onChange={(event) => patch(node.id, "kind", event.target.value)}
              >
                {["host", "firewall", "network"].map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="field-label">Public starter binding</span>
              <select
                className="input"
                aria-label={`Topology node ${index + 1} binding`}
                value={node.binding ?? ""}
                onChange={(event) =>
                  patch(node.id, "binding", event.target.value)
                }
              >
                <option value="">No binding</option>
                {bindings.map((id) => (
                  <option key={id}>{id}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn-ghost btn-sm text-danger self-end"
              onClick={() =>
                change({
                  ...value,
                  nodes: value.nodes.filter((item) => item.id !== node.id),
                  links: value.links.filter(
                    (link) => link.from !== node.id && link.to !== node.id,
                  ),
                })
              }
            >
              Remove node {index + 1}
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="btn-secondary btn-sm"
        disabled={value.nodes.length < 2 || value.links.length >= 40}
        onClick={() =>
          change({
            ...value,
            links: [
              ...value.links,
              {
                id: "link-" + contentId(),
                from: value.nodes[0].id,
                to: value.nodes[1].id,
                label: "",
              },
            ],
          })
        }
      >
        Add topology connection
      </button>
      {value.links.map((link, index) => (
        <div
          key={link.id}
          className="grid gap-3 sm:grid-cols-2 rounded-md border border-line p-3"
        >
          {(["from", "to"] as const).map((key) => (
            <label key={key}>
              <span className="field-label">{key}</span>
              <select
                className="input"
                aria-label={`Topology connection ${index + 1} ${key}`}
                value={link[key]}
                onChange={(event) =>
                  change({
                    ...value,
                    links: value.links.map((item) =>
                      item.id === link.id
                        ? { ...item, [key]: event.target.value }
                        : item,
                    ),
                  })
                }
              >
                {value.nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            <span className="field-label">Connection label</span>
            <input
              className="input"
              aria-label={`Topology connection ${index + 1} label`}
              maxLength={160}
              value={link.label}
              onChange={(event) =>
                change({
                  ...value,
                  links: value.links.map((item) =>
                    item.id === link.id
                      ? { ...item, label: event.target.value }
                      : item,
                  ),
                })
              }
            />
          </label>
          <button
            type="button"
            className="btn-ghost btn-sm text-danger self-end"
            onClick={() =>
              change({
                ...value,
                links: value.links.filter((item) => item.id !== link.id),
              })
            }
          >
            Remove connection {index + 1}
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn-secondary btn-sm"
        onClick={() => {
          try {
            validateExerciseTopology(value, bindings);
            setError("");
          } catch (error) {
            setError((error as Error).message);
          }
        }}
      >
        Validate topology
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {topology && <ExerciseTopologyDiagram topology={value} />}
    </details>
  );
}

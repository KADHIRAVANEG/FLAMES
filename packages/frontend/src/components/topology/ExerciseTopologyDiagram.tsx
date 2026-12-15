import { useId } from "react";
import type { ExerciseTopology } from "@fortisim/engine";
export function ExerciseTopologyDiagram({
  topology,
}: {
  topology: ExerciseTopology;
}) {
  const marker = useId().replace(/:/g, "");
  const points = new Map(
    topology.nodes.map((node, i) => [
      node.id,
      { x: 140 + (i % 3) * 260, y: 70 + Math.floor(i / 3) * 160 },
    ]),
  );
  const height = Math.max(160, Math.ceil(topology.nodes.length / 3) * 160);
  return (
    <section
      className="card p-4 space-y-3 min-w-0"
      aria-label="Exercise topology"
    >
      <div>
        <h2 className="font-semibold text-sm text-ink">Exercise topology</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Instructor-provided logical network plan. Connections do not grant
          permission or imply physical cabling.
        </p>
      </div>
      {!!topology.nodes.length && (
        <div className="overflow-auto max-h-[600px] rounded-md border border-line bg-sunken">
          <svg
            aria-hidden="true"
            viewBox={`0 0 800 ${height}`}
            className="block w-full min-w-[560px]"
            style={{ color: "rgb(var(--body))" }}
          >
            <defs>
              <marker
                id={marker}
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L8,3 z" fill="currentColor" />
              </marker>
            </defs>
            {topology.links.map((link) => {
              const a = points.get(link.from),
                b = points.get(link.to);
              if (!a || !b) return null;
              return (
                <g key={link.id}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="currentColor"
                    strokeWidth="1.5"
                    markerEnd={`url(#${marker})`}
                  />
                  <text
                    x={(a.x + b.x) / 2}
                    y={(a.y + b.y) / 2 - 12}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                  >
                    {link.label.slice(0, 28)}
                  </text>
                </g>
              );
            })}
            {topology.nodes.map((node) => {
              const p = points.get(node.id)!;
              return (
                <g key={node.id}>
                  <rect
                    x={p.x - 105}
                    y={p.y - 40}
                    width="210"
                    height="80"
                    rx="7"
                    fill="rgb(var(--surface))"
                    stroke="rgb(var(--line-strong))"
                  />
                  <text
                    x={p.x}
                    y={p.y - 14}
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="600"
                    fill="currentColor"
                  >
                    {node.label.slice(0, 27)}
                  </text>
                  <text
                    x={p.x}
                    y={p.y + 6}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                  >
                    {node.zone.slice(0, 28) || node.kind}
                  </text>
                  <text
                    x={p.x}
                    y={p.y + 24}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                  >
                    {node.address.slice(0, 28)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
      <details>
        <summary className="cursor-pointer text-xs font-medium text-body">
          Topology details and connections
        </summary>
        <ul className="mt-3 space-y-2 text-xs text-body">
          {topology.nodes.map((node) => (
            <li key={node.id} className="[overflow-wrap:anywhere]">
              <strong>{node.label}</strong> · {node.kind}
              {node.zone && ` · ${node.zone}`}
              {node.address && ` · ${node.address}`}
              {node.binding && ` · Starter: ${node.binding}`}
            </li>
          ))}
        </ul>
        <ul className="mt-3 space-y-2 text-xs text-muted">
          {topology.links.map((link) => (
            <li key={link.id}>
              {topology.nodes.find((n) => n.id === link.from)?.label} →{" "}
              {topology.nodes.find((n) => n.id === link.to)?.label}
              {link.label && ` · ${link.label}`}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

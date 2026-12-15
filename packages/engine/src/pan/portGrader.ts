export interface PanPhysicalPort {
  id: string;
  zone: string;
  label?: string;
}
type Check = { desc: string; fn: (p: PanPhysicalPort[]) => boolean };
const zoneOf = (p: PanPhysicalPort[], id: string) =>
  p.find((x) => x.id === id)?.zone;
const inZone = (id: string, zone: string): Check => ({
  desc: `${id} in ${zone}`,
  fn: (p) => zoneOf(p, id) === zone,
});
const othersUnassigned = (used: string[]): Check => ({
  desc: "All other data ports left unassigned",
  fn: (p) =>
    p
      .filter((x) => x.id.startsWith("ethernet") && !used.includes(x.id))
      .every((x) => x.zone === "unassigned"),
});

export const PAN_PORT_EXERCISES: {
  id: string;
  title: string;
  description: string;
  checks: Check[];
}[] = [
  {
    id: "pan-port-01",
    title: "Basic Port Assignment",
    description:
      "Assign ethernet1/1 to Untrust (WAN) and ethernet1/2 to Trust (LAN). Leave others unassigned.",
    checks: [
      inZone("ethernet1/1", "Untrust"),
      inZone("ethernet1/2", "Trust"),
      othersUnassigned(["ethernet1/1", "ethernet1/2"]),
    ],
  },
  {
    id: "pan-port-02",
    title: "DMZ & HA Assignment",
    description:
      "Keep eth1/1 Untrust and eth1/2 Trust. Add eth1/3 as DMZ and eth1/6 as HA. Leave the remaining data ports unassigned.",
    checks: [
      inZone("ethernet1/1", "Untrust"),
      inZone("ethernet1/2", "Trust"),
      inZone("ethernet1/3", "DMZ"),
      inZone("ethernet1/6", "HA"),
      othersUnassigned([
        "ethernet1/1",
        "ethernet1/2",
        "ethernet1/3",
        "ethernet1/6",
      ]),
    ],
  },
];

export function gradePanPorts(taskId: string, ports: PanPhysicalPort[]) {
  const scenario = PAN_PORT_EXERCISES.find((item) => item.id === taskId);
  if (!scenario) throw new Error("Unknown PAN port task.");
  return [
    ...scenario.checks.map((check) => ({
      desc: check.desc,
      pass: check.fn(ports),
    })),
    {
      desc: "MGT remains a dedicated Management port",
      pass: ports.some(
        (port) => port.id === "management" && port.zone === "Management",
      ),
    },
  ];
}

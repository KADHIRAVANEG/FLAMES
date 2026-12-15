import { PAN_PORT_EXERCISES } from "@fortisim/engine";
import { apiJson } from "../../api/http";
import { TaskTopology } from "../../components/policyObjects/TaskTopology";
import { useSimulatorDraft } from "../../drafts/useSimulatorDraft";
import { DraftWorkspace } from "../../drafts/DraftWorkspace";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PanSession } from "../../hooks/usePanSession";
import { LessonFrame } from "../../components/shell/LessonFrame";
import { CheckYourWork, ConsoleFrame } from "../../components/lesson/LessonParts";
import { Section } from "../../components/ui/primitives";
import { Icon } from "../../components/ui/Icon";
import { PanChassisDiagram, PanPortZone, PanPortAssignment as PPA, PAN_ZONE_COLORS } from "../../components/policyObjects/PanChassisDiagram";

const SCENARIOS = PAN_PORT_EXERCISES;

const INIT_PORTS: PPA[] = [
  ...Array.from({ length: 8 }, (_, i): PPA => ({ id: `ethernet1/${i + 1}`, zone: "unassigned", label: `eth1/${i + 1}` })),
  // MGT is a dedicated out-of-band interface; it never joins a data-plane zone.
  { id: "management", zone: "Management", label: "MGT", locked: true },
];
const DATA_ZONES: PanPortZone[] = ["unassigned", "Trust", "Untrust", "DMZ", "HA"];

export function PanPortAssignment({ session }: { session: PanSession }) {
  const requested = useSearchParams()[0].get("task");
  const [scenarioIdx, setScenarioIdx] = useState(() => Math.max(0, SCENARIOS.findIndex(s => s.id === requested)));
  useEffect(() => {
    const index = SCENARIOS.findIndex(s => s.id === requested);
    if (index >= 0) { setScenarioIdx(index); setResults(null); }
  }, [requested]);
  const scenario = SCENARIOS[scenarioIdx];
  const persisted = useSimulatorDraft<PPA[]>("paloalto", scenario.id, "pan-ports", INIT_PORTS);
  const ports = persisted.value, setPorts = persisted.setValue;
  const [results, setResults] = useState<{desc:string; pass:boolean}[]|null>(null);

  useEffect(() => { setResults(null); }, [ports]);

  const passed = results?.filter(r => r.pass).length ?? 0;
  const total = scenario.checks.length + 1;
  const [gradeError,setGradeError]=useState<string|null>(null);

  function onChangeZone(id: string, newZone: PanPortZone) {
    setPorts(prev => prev.map(p => p.id === id && !p.locked ? { ...p, zone: newZone } : p));
    setResults(null);
  }

  async function grade() {
    setGradeError(null);
    try {
      const report=await apiJson<{results:{desc:string;pass:boolean}[];overallPassed:boolean}>(`/api/pan/grade/${scenario.id}`,{config:ports});
      setResults(report.results);
      if(report.overallPassed)session.markTaskComplete(scenario.id);
    }catch(error){setGradeError(error instanceof Error?error.message:"Port check unavailable.");}
  }

  return (
    <LessonFrame title={scenario.title} brief={scenario.description}>
      {gradeError&&<p role="alert" className="mb-4 text-danger">{gradeError}</p>}
      <DraftWorkspace draft={persisted.controls}>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <ConsoleFrame path={["Device", "Physical ports"]}>
            <div className="p-4">
              <PanChassisDiagram ports={ports} onChange={onChangeZone} />
            </div>
          </ConsoleFrame>

          <CheckYourWork
            onSubmit={grade}
            result={results && { passed: passed === total, checks: results.map(r => ({ label: r.desc, passed: r.pass })) }}
          />
        </div>

        <aside className="min-w-0 space-y-4">
          <TaskTopology vendor="paloalto" family="ports" config={ports}/>
          <Section
            title="Zone assignments"
            actions={<button onClick={() => { setPorts(INIT_PORTS); setResults(null); }} className="btn-ghost btn-sm"><Icon name="refresh" size={14} />Reset</button>}
            bodyClassName="px-5 py-2"
          >
            <ul className="divide-y divide-line">
              {ports.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="flex items-center gap-2 font-mono text-xs text-ink">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: PAN_ZONE_COLORS[p.zone] }} />{p.id}
                  </span>
                  {p.locked
                    ? <span className="text-xs text-muted">{p.zone} (dedicated)</span>
                    : <select aria-label={`Zone for ${p.id}`} value={p.zone} onChange={e => onChangeZone(p.id, e.target.value as PanPortZone)} className="input h-8 w-32 text-xs">
                        {DATA_ZONES.map(z => <option key={z} value={z}>{z === "unassigned" ? "Unassigned" : z}</option>)}
                      </select>}
                </li>
              ))}
            </ul>
          </Section>
        </aside>
      </div>
    </DraftWorkspace>
    </LessonFrame>
  );
}

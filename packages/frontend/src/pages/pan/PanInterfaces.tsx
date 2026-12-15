import { TaskTopology } from "../../components/policyObjects/TaskTopology";
import { useSimulatorDraft } from "../../drafts/useSimulatorDraft";
import { DraftWorkspace } from "../../drafts/DraftWorkspace";

import { type TutorSource } from "../../components/TutorSourceTag";
import { LessonFrame } from "../../components/shell/LessonFrame";
import { CheckYourWork, ConsoleFrame } from "../../components/lesson/LessonParts";
import { KnowledgeCheckCard } from "../../components/HardQuestionCard";
import { Callout } from "../../components/ui/primitives";
import { Icon } from "../../components/ui/Icon";
import { apiJson, apiFetch } from "../../api/http";
import { lazy, Suspense, useState, useRef, useEffect } from "react";
import { PanSession } from "../../hooks/usePanSession";

const PanApplianceViewer = lazy(() => import("../../hardware/PanApplianceViewer").then(module => ({ default: module.PanApplianceViewer })));

type IfaceType = "layer3" | "layer2" | "tap" | "ha" | "management";
type IfaceZone = "Trust" | "Untrust" | "DMZ" | "Management" | "HA" | "—";

interface Interface {
  id: string;
  type: IfaceType;
  zone: IfaceZone;
  ip: string;
  link: boolean;
  speed: string;
  comment: string;
}

const DEFAULT_IFACES: Interface[] = [
  { id:"ethernet1/1", type:"layer3",     zone:"—",          ip:"",                link:true,  speed:"1G",   comment:"WAN uplink to ISP" },
  { id:"ethernet1/2", type:"layer3",     zone:"—",          ip:"",                link:true,  speed:"1G",   comment:"Internal LAN" },
  { id:"ethernet1/3", type:"layer3",     zone:"—",          ip:"",                link:false, speed:"1G",   comment:"DMZ segment" },
  { id:"ethernet1/4", type:"layer3",     zone:"—",          ip:"",                link:false, speed:"1G",   comment:"" },
  { id:"ethernet1/5", type:"layer3",     zone:"—",          ip:"",                link:false, speed:"1G",   comment:"" },
  { id:"ethernet1/6", type:"ha",         zone:"—",          ip:"",                link:true,  speed:"1G",   comment:"HA1 heartbeat" },
  { id:"ethernet1/7", type:"ha",         zone:"—",          ip:"",                link:true,  speed:"1G",   comment:"HA2 sync" },
  { id:"ethernet1/8", type:"layer3",     zone:"—",          ip:"",                link:false, speed:"1G",   comment:"" },
  { id:"management",  type:"management", zone:"—",          ip:"",                link:true,  speed:"1G",   comment:"OOB management" },
];

const ZONE_COLOR: Record<string,string> = {
  Trust:"#22c55e", Untrust:"#ef4444", DMZ:"#f97316", Management:"#7c3aed", HA:"#3b82f6", "—":"#d1d5db",
};

const ZONES: IfaceZone[] = ["Trust","Untrust","DMZ","Management","HA","—"];

export function PanInterfaces({ session }: { session: PanSession }) {
  const persisted = useSimulatorDraft<Interface[]>("paloalto", "pan-iface-01", "pan-interfaces", DEFAULT_IFACES);
  const ifaces = persisted.value, setIfaces = persisted.setValue;
  const [selectedInterface, setSelectedInterface] = useState<string | null>(null);
  const [editing, setEditing] = useState<string|null>(null);
  const [editVal, setEditVal] = useState<Partial<Interface>>({});
  
  const [results, setResults] = useState<{desc:string;pass:boolean}[]|null>(null);
  const [gradeError,setGradeError]=useState<string|null>(null);
  const [aiFeedback, setAiFeedback] = useState<string|null>(null);
  const [aiSource, setAiSource] = useState<TutorSource|null>(null);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  

  const scenarioId = "pan-iface-01";

  const feedbackGeneration = useRef(0);
  useEffect(() => {
    feedbackGeneration.current++;
    setResults(null); setAiFeedback(null); setAiSource(null); setLoadingFeedback(false);
    return () => { feedbackGeneration.current++; };
  }, [ifaces]);

  function startEdit(iface: Interface) {
    setSelectedInterface(iface.id);
    setEditing(iface.id);
    setEditVal({ zone:iface.zone, ip:iface.ip, type:iface.type, comment:iface.comment });
  }

  function saveEdit(id: string) {
    setIfaces(prev=>prev.map(i=>i.id===id?{...i,...editVal}:i));
    setEditing(null);
  }

  async function grade() {
    setGradeError(null);
    const generation = ++feedbackGeneration.current;
    setAiFeedback(null); setAiSource(null); setLoadingFeedback(false);
    let checks:{desc:string;pass:boolean}[];
    try { const report=await apiJson<{results:{desc:string;pass:boolean}[]}>(`/api/pan/grade/${scenarioId}`,{config:ifaces}); if(generation!==feedbackGeneration.current)return; checks=report.results; }
    catch(error){if(generation===feedbackGeneration.current){setGradeError(error instanceof Error?error.message:"Interface check unavailable.");setAiSource(null);}return;}
    setResults(checks);
    if (checks.every(c => c.pass)) {
      session.markTaskComplete(scenarioId);
    } else {
      const failing = checks.filter(c => !c.pass).map(c => c.desc);
      setLoadingFeedback(true); setAiFeedback(null);
      apiFetch("/api/pan/feedback", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ taskId: "pan-iface-01", exerciseTitle: "Interface Configuration", failingChecks: failing })
      }).then(r => { if (!r.ok) throw new Error("Tutor unavailable"); return r.json(); })
        .then(d => { if (generation === feedbackGeneration.current) { setAiFeedback(d.feedback ?? null); setAiSource(d.source ?? null); } })
        .catch(() => { if (generation === feedbackGeneration.current) { setAiFeedback(null); setAiSource(null); } })
        .finally(() => { if (generation === feedbackGeneration.current) setLoadingFeedback(false); });
    }
  }


  const passed = results?.filter(r=>r.pass).length??0;

  const zoneBadge = (zone: IfaceZone) => zone === "—" ? <span className="text-faint">none</span> : <span className="badge" style={{ background: ZONE_COLOR[zone] + "1f", color: ZONE_COLOR[zone] }}>{zone}</span>;

  return (
    <LessonFrame
      title="Interface Configuration"
      brief={<>Configure the PA-220 for a small branch. Make <code>ethernet1/1</code> a Layer 3 interface in <b>Untrust</b> with <code>203.0.113.1/30</code>, and <code>ethernet1/2</code> a Layer 3 interface in <b>Trust</b> with <code>10.0.0.1/24</code>. Give the out-of-band <code>MGT</code> port <code>192.168.1.1/24</code>.</>}
      hint="The MGT port is separate from the data plane, so think about whether it should belong to a security zone at all."
    >
      {gradeError&&<p role="alert" className="mb-4 text-danger">{gradeError}</p>}
      <DraftWorkspace draft={persisted.controls}>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <ConsoleFrame path={["Network", "Interfaces", "Ethernet"]}>
            <section className="border-b border-line p-4" aria-label="Interactive PA-220 interface model">
              <Suspense fallback={<p role="status" className="min-h-[260px] text-sm text-muted">Loading PA-220 interface viewer…</p>}>
                <PanApplianceViewer interfacePorts={ifaces} selectedInterface={selectedInterface} onSelectInterface={id => { const iface = ifaces.find(item => item.id === id); if (iface) startEdit(iface); }} />
              </Suspense>
            </section>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="bg-sunken text-body text-left border-b border-line-strong">
                    {["Interface", "Type", "Security Zone", "IP Address", "Link", "Comment", ""].map((h, i) => <th key={i} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {ifaces.map(iface => {
                    const edit = editing === iface.id;
                    return (
                      <tr key={iface.id} aria-selected={selectedInterface === iface.id} className={`border-b border-line ${edit ? "bg-accent-soft/50" : "hover:bg-sunken/60"}`}>
                        <td className="px-3 py-2 font-mono text-xs font-semibold text-ink">{iface.id}</td>
                        <td className="px-3 py-2">{edit
                          ? <select aria-label={`${iface.id} type`} className="input h-8 w-32" value={editVal.type} onChange={e => setEditVal(v => ({ ...v, type: e.target.value as IfaceType }))}>
                              <option value="layer3">Layer 3</option><option value="layer2">Layer 2</option><option value="tap">Tap</option><option value="ha">HA</option><option value="management">Management</option>
                            </select>
                          : <span className="font-mono text-xs">{iface.type}</span>}</td>
                        <td className="px-3 py-2">{edit
                          ? <select aria-label={`${iface.id} zone`} className="input h-8 w-32" value={editVal.zone} onChange={e => setEditVal(v => ({ ...v, zone: e.target.value as IfaceZone }))}>
                              {ZONES.map(z => <option key={z} value={z}>{z === "—" ? "None" : z}</option>)}
                            </select>
                          : zoneBadge(iface.zone)}</td>
                        <td className="px-3 py-2">{edit
                          ? <input aria-label={`${iface.id} IP address`} className="input h-8 w-40 font-mono" value={editVal.ip ?? ""} onChange={e => setEditVal(v => ({ ...v, ip: e.target.value }))} placeholder="x.x.x.x/nn" />
                          : <span className="font-mono text-xs">{iface.ip || <span className="text-faint">—</span>}</span>}</td>
                        <td className="px-3 py-2 text-xs"><span className={`inline-flex items-center gap-1.5 ${iface.link ? "text-success" : "text-muted"}`}><span className={`w-1.5 h-1.5 rounded-full ${iface.link ? "bg-success" : "bg-line-strong"}`} />{iface.link ? "Up" : "Down"}</span></td>
                        <td className="px-3 py-2 text-xs text-muted">{edit
                          ? <input aria-label={`${iface.id} comment`} className="input h-8 w-44" value={editVal.comment ?? ""} onChange={e => setEditVal(v => ({ ...v, comment: e.target.value }))} />
                          : iface.comment || <span className="text-faint">—</span>}</td>
                        <td className="pr-3 py-2 text-right whitespace-nowrap">{edit
                          ? <span className="inline-flex gap-1.5"><button onClick={() => saveEdit(iface.id)} className="btn-primary btn-sm h-7">Save</button><button onClick={() => setEditing(null)} className="btn-secondary btn-sm h-7">Cancel</button></span>
                          : <button onClick={() => startEdit(iface)} className="btn-secondary btn-sm h-7"><Icon name="edit" size={13} />Edit</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </ConsoleFrame>

          <CheckYourWork
            onSubmit={grade}
            result={results && { passed: passed === results.length, checks: results.map(r => ({ label: r.desc, passed: r.pass })) }}
            tutor={{ text: aiFeedback, source: aiSource, loading: loadingFeedback }}
          />

          <KnowledgeCheckCard platform="paloalto" taskId={scenarioId} completed={session.completedTaskIds.has(scenarioId)} onComplete={session.markTaskComplete} />
        </div>

        <aside className="min-w-0 space-y-4">
          <TaskTopology vendor="paloalto" family="pan-interfaces" config={ifaces}/>
          <Callout tone="info" title="Zones come first">
            Data-plane interfaces use security zones to define policy boundaries. The dedicated MGT port is out-of-band management and does not join a data-plane security zone. Assigning a zone alone does not configure every policy or service setting.
          </Callout>
          <Callout tone="tip" title="Interface types">
            <b>Layer 3</b> routes between subnets, <b>Layer 2</b> switches, <b>Virtual Wire</b> inspects transparently, and <b>Tap</b> only monitors mirrored traffic.
          </Callout>
        </aside>
      </div>
    </DraftWorkspace>
    </LessonFrame>
  );
}

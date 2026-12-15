import { Request, Response } from "express";
import { generateKnowledgeCheck } from "../services/nimKnowledgeCheck";
import { checkAnswer, hideAnswer, shuffleChoices } from "../services/questionStore";

export const TASK_CONCEPTS: Record<string, { title: string; concept: string }> = {
"dns-resolver-01": {"title": "Approved DNS Resolver", "concept": "Why DNS policy must consider protocol and approved destination, not just a port number."},
"admin-jump-host-01": {"title": "Restricted Administration Path", "concept": "Restricting forwarded administration to a named source host and destination service."},
"quarantine-exception-01": {"title": "Quarantine Before Broad Access", "concept": "Why a specific quarantine deny must precede an overlapping allow and log the matching decision."},
"monitoring-collector-01": {"title": "Monitoring Collector Access", "concept": "One-way telemetry and separate authorized collector administration."},
"time-service-01": {"title": "Controlled Time Synchronization", "concept": "Protocol and destination restrictions for network time synchronization."},
"partner-allowlist-01": {"title": "Partner Source Allowlist", "concept": "CIDR boundaries and source allowlists for inbound services."},

  // Port Assignment
  "port-assignment-01": {
    title: "Basic Port Assignment",
    concept: "Why public-facing servers belong in a DMZ zone rather than the LAN, and what isolation guarantees a zone boundary actually provides vs. what it doesn't.",
  },
  "port-multi-dmz-01": {
    title: "Multi-Server DMZ",
    concept: "Lateral movement risk when multiple servers share a single DMZ segment vs. dedicated ports — and why segment isolation matters even inside the same zone.",
  },
  "port-redundant-wan-01": {
    title: "Redundant WAN Uplinks",
    concept: "What dual-WAN zone assignment does and does NOT configure automatically — specifically that failover/routing policy is separate from zone membership.",
  },
  "port-large-office-01": {
    title: "Larger Office Network",
    concept: "Security consequences of a flat LAN design with many ports in a single zone — blast radius of a single compromised host and why micro-segmentation matters.",
  },
  "port-position-trap-01": {
    title: "Don't Assume by Position",
    concept: "Why physical port position on a chassis is an unreliable indicator of intended zone — and the misassignment risks that follow from position-based assumptions.",
  },
  // Interface Config
  "interface-ip-01": {
    title: "Interface IP Assignment",
    concept: "Why each routed interface must be on a distinct subnet — routing conflicts, ARP behaviour, and what breaks when two interfaces share an overlapping address space.",
  },
  "interface-access-01": {
    title: "Administrative Access Control",
    concept: "Attack surface created by enabling management protocols (SSH, HTTPS) on a WAN-facing interface — and the principle of restricting admin plane access to trusted zones only.",
  },
  "interface-custom-01": {
    title: "Custom Addressing Scheme",
    concept: "Why a smaller subnet prefix (e.g. /26 vs /24) is deliberately chosen for a DMZ with few hosts — address space scoping, broadcast domain size, and exposure reduction.",
  },
  // Firewall Policy
  "web-server-access-01": {
    title: "Web Server Access",
    concept: "Correct directionality and service scope for a WAN-to-DMZ ACCEPT rule — interface direction, service matching, and why 'any' service is dangerous even for a single server.",
  },
  "db-lockdown-01": {
    title: "Database Server Lockdown",
    concept: "First-match-wins rule ordering when a specific DENY must take effect before a broader ACCEPT — and why rule position, not just content, determines behaviour.",
  },
  "dmz-multi-service-01": {
    title: "DMZ Multi-Service",
    concept: "How to allow multiple distinct inbound services to a DMZ host while preventing the DMZ from initiating connections into the LAN — the semi-trusted zone model.",
  },
  "inter-zone-trust-01": {
    title: "Inter-Zone Trust",
    concept: "What a DMZ-to-LAN ACCEPT rule actually enables for an attacker who has compromised a DMZ host — pivot paths and why asymmetric zone rules matter.",
  },
  "full-network-policy-01": {
    title: "Full Network Policy",
    concept: "Ordering specific rules above general rules in a first-match-wins engine — shadowing, rule precedence, and composing a complete multi-zone policy without gaps.",
  },
  "multi-system-block-01": {
    title: "Block System 2",
    concept: "Placing a narrow DENY rule above a broad ACCEPT in first-match-wins evaluation to carve out one host from a subnet-wide allow — and what breaks if the order is reversed.",
  },
  "web-filter-instagram-01": {
    title: "Block Instagram",
    concept: "Why IP/port rules cannot reliably block a specific HTTPS domain — and what web filtering profiles do that standard policy rules cannot.",
  },
  "server-segmentation-01": {
    title: "Server Segmentation",
    concept: "Deliberate one-way asymmetric access between subnets — why blocking server-initiated connections to workstations limits attacker pivot range after a server is compromised.",
  },
  "guest-isolation-01": {
    title: "Guest Network Isolation",
    concept: "Enforcing isolation between two subnets that share a zone via explicit bidirectional DENY rules — and why shared zone membership doesn't imply automatic isolation.",
  },
  "multi-dmz-access-01": {
    title: "Multi-Server DMZ Access Control",
    concept: "Restricting a management server to LAN-only SSH access while other DMZ servers accept WAN traffic — and why the absence of a WAN rule is itself the security control.",
  },
  "firewall-final-01": { title: "Firewall Policy Final", concept: "Composing least-privilege, ordered firewall policies across WAN, LAN, DMZ, guest, and filtered web traffic." },
  "interface-full-01": { title: "Interface Config Final", concept: "Applying correct interface addressing, roles, subnet masks, and minimal administrative access across security zones." },
  "port-final-01": { title: "Port Assignment Final", concept: "Assigning physical links to trust zones based on connected systems and security boundaries rather than chassis position." },
};

export const getKnowledgeCheck = async (req: Request, res: Response) => {
  const { taskId } = req.params;
  const meta = Object.prototype.hasOwnProperty.call(TASK_CONCEPTS, taskId) ? TASK_CONCEPTS[taskId] : undefined;

  if (!meta) {
    res.status(404).json({ error: `No concept mapping for task: ${taskId}` });
    return;
  }

  try {
    const question = await generateKnowledgeCheck(taskId, meta.title, meta.concept);
    res.json({ ...hideAnswer(shuffleChoices(question), {owner:res.locals.completionOwner,vendor:"fortigate",taskId:req.params.taskId}), source: question.source ?? "ai" });
  } catch (err: unknown) {
    res.status(503).json({ error: "Knowledge checks are unavailable. Your lab configuration is still usable." });
  }
};

export const answerKnowledgeCheck = (req: Request, res: Response) => {
  try {
    res.json({ correct: checkAnswer(req.body?.questionId, req.body?.selectedIndex, {owner:res.locals.completionOwner,vendor:"fortigate"}, binding => res.locals.recordCompletion?.(binding.vendor,binding.taskId,"knowledge-check")) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Invalid answer" });
  }
};

import { recordPassed } from "../progress/evidence";
// ============================================================================
// POST /api/interface-submissions/:scenarioId/grade
// POST /api/interface-submissions/:scenarioId/feedback
// Same pattern as policy submissions: grade first, AI feedback if failed,
// diagnostics never contain the correct answer values.
// ============================================================================

import { Router } from "express";
import { gradeInterfaceSubmission, ALL_INTERFACE_SCENARIOS, interfaceFullScenario } from "@fortisim/engine";
import { getFeedbackForInterfaceReport } from "../services/nimInterfaceFeedback";
import { ensureScenarioMatches, parseInterfaceSubmission } from "../validation";

export const interfaceSubmissionsRouter = Router();

// ALL_INTERFACE_SCENARIOS covers only the 3 regular exercises; the Final
// Assignment (interface-full-01) is defined separately so it isn't shown
// twice in the task list, and must be searched here too, or grading it 404s.
const ALL_INTERFACE_SCENARIOS_AND_FINAL = [...ALL_INTERFACE_SCENARIOS, interfaceFullScenario];

function getScenario(id: string) {
  return ALL_INTERFACE_SCENARIOS_AND_FINAL.find((s) => s.id === id);
}

interfaceSubmissionsRouter.post("/:scenarioId/grade", (req, res) => {
  const scenario = getScenario(req.params.scenarioId);
  if (!scenario) return res.status(404).json({ error: `Scenario "${req.params.scenarioId}" not found` });
  try {
    const submission = parseInterfaceSubmission(req.body);
    ensureScenarioMatches(req.params.scenarioId, submission.scenarioId);
    const report = gradeInterfaceSubmission(scenario, submission);
    recordPassed(res,"fortigate",scenario.id,report.overallPassed);
    res.json(report);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Invalid submission" });
  }
});

interfaceSubmissionsRouter.post("/:scenarioId/feedback", async (req, res) => {
  const scenario = getScenario(req.params.scenarioId);
  if (!scenario) return res.status(404).json({ error: `Scenario "${req.params.scenarioId}" not found` });
  let report;
  try {
    const submission = parseInterfaceSubmission(req.body);
    ensureScenarioMatches(req.params.scenarioId, submission.scenarioId);
    report = gradeInterfaceSubmission(scenario, submission);
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : "Invalid submission" });
  }
  recordPassed(res,"fortigate",scenario.id,report.overallPassed);
  if (report.overallPassed) return res.json({ report });
  const hint = await getFeedbackForInterfaceReport(scenario.title, report);
  res.json({ report, aiRemark: hint.text, remarkSource: hint.source });
});

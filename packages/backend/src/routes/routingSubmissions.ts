import { Router } from "express";
import {
  evaluateRoutingConfiguration,
  staticRoutingScenario,
  isSimulatorConfiguration,
  type StaticRoute,
} from "@fortisim/engine";
import { recordPassed } from "../progress/evidence";
export const routingSubmissionsRouter = Router();
routingSubmissionsRouter.post("/:taskId/grade", (req, res) => {
  if (req.params.taskId !== staticRoutingScenario.id) {
    res.status(404).json({ error: "Unknown routing task." });
    return;
  }
  if (!isSimulatorConfiguration("routing", req.body?.config)) {
    res
      .status(400)
      .json({ error: "Submit a valid static route configuration." });
    return;
  }
  const report = evaluateRoutingConfiguration(
    {
      staticRoutes: req.body.config as StaticRoute[],
      sdwanMembers: [],
      sdwanRules: [],
    },
    staticRoutingScenario.expectedConfig,
  );
  recordPassed(res, "fortigate", staticRoutingScenario.id, report.success);
  res.json(report);
});

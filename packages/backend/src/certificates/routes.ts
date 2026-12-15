import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
  COMPLETION_TASKS,
  DEFAULT_CERTIFICATE_TEMPLATE,
  validateCertificateTemplate,
  renderCertificate,
  type CertificateDetails,
  type CertificateTemplate,
  type CertificateVendor,
} from "@fortisim/engine";
import { migrate } from "../db/migrations";
import { PlatformStore } from "../platform/store";
import { ContentStore } from "../content/store";
import { requestUser } from "../platform/auth";
import { academyRequest } from "../integration/academy";
import { CompletionEvidence, identityScope } from "../progress/evidence";

export function certificatesRouter(
  accounts: PlatformStore,
  content: ContentStore,
  academy: boolean,
  evidence: CompletionEvidence,
) {
  const db = content.db;
  migrate(db, "certificates", [
    {
      version: 1,
      name: "Internal completion certificates",
      sql: `CREATE TABLE certificate_templates (vendor TEXT PRIMARY KEY, template_json TEXT NOT NULL);
 CREATE TABLE certificate_roll_numbers (scope TEXT NOT NULL,user_id TEXT NOT NULL,roll_number TEXT NOT NULL,PRIMARY KEY(scope,user_id));
 CREATE TABLE certificates (id TEXT PRIMARY KEY,scope TEXT NOT NULL,user_id TEXT NOT NULL,vendor TEXT NOT NULL,snapshot_json TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(scope,user_id,vendor));`,
    },
    {
      version: 2,
      name: "Certificate correction audit history",
      sql: `CREATE TABLE certificate_history (id TEXT PRIMARY KEY,scope TEXT NOT NULL,user_id TEXT NOT NULL,vendor TEXT NOT NULL,snapshot_json TEXT NOT NULL,replaced_by TEXT NOT NULL,reason TEXT NOT NULL,staff_id TEXT NOT NULL,changed_at INTEGER NOT NULL);`,
    },
  ]);
  const scope = identityScope(academy);
  const router = Router();
  router.use((req, res, next) => {
    const user = academy ? res.locals.academyUser : requestUser(req, accounts);
    if (!user) {
      res.status(401).json({ error: "Sign in to access certificates." });
      return;
    }
    res.locals.certificateUser = user;
    next();
  });
  const admin = (req: any, res: any, next: any) => {
    const u = res.locals.certificateUser;
    if (academy ? !u.canManageContent : u.role !== "instructor") {
      res.status(403).json({ error: "Content administrator access required." });
      return;
    }
    next();
  };
  const template = (vendor: string): CertificateTemplate => {
    const row = db
      .prepare("SELECT template_json FROM certificate_templates WHERE vendor=?")
      .get(vendor);
    return row ? JSON.parse(row.template_json) : DEFAULT_CERTIFICATE_TEMPLATE;
  };
  router.get("/admin/templates", admin, (_req, res) =>
    res.json({
      fortigate: template("fortigate"),
      paloalto: template("paloalto"),
    }),
  );
  router.put("/admin/templates/:vendor", admin, (req, res) => {
    if (!["fortigate", "paloalto"].includes(req.params.vendor)) {
      res.status(400).json({ error: "Unknown vendor." });
      return;
    }
    try {
      const value = validateCertificateTemplate(req.body);
      db.prepare(
        "INSERT INTO certificate_templates VALUES (?,?) ON CONFLICT(vendor) DO UPDATE SET template_json=excluded.template_json",
      ).run(req.params.vendor, JSON.stringify(value));
      res.json({ template: value });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });
  router.put("/admin/roll-number", admin, (req, res) => {
    if (academy) {
      res
        .status(409)
        .json({ error: "Update roll numbers in Academy profiles." });
      return;
    }
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const roll = req.body?.rollNumber;
    const user = accounts.findEmail(email)?.user;
    if (!user || !boundedText(roll, 64)) {
      res.status(400).json({
        error:
          "Enter an existing local account email and a roll number of up to 64 characters.",
      });
      return;
    }
    db.prepare(
      "INSERT INTO certificate_roll_numbers VALUES (?,?,?) ON CONFLICT(scope,user_id) DO UPDATE SET roll_number=excluded.roll_number",
    ).run(scope, user.id, roll.trim());
    res.json({ saved: true });
  });
  router.get("/admin/issued", admin, (req, res) => {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";
    const rows = db
      .prepare(
        `SELECT id,snapshot_json FROM certificates
      WHERE scope=? AND instr(lower(id || ' ' || json_extract(snapshot_json,'$.details.name') || ' ' || json_extract(snapshot_json,'$.details.rollNumber')),lower(?)) > 0
      ORDER BY created_at DESC LIMIT 101`,
      )
      .all(scope, search);
    const items = rows.map((row: { id: string; snapshot_json: string }) => ({
      id: row.id,
      ...JSON.parse(row.snapshot_json).details,
    }));
    res.json({
      certificates: items.slice(0, 100),
      hasMore: items.length > 100,
    });
  });
  router.post("/admin/issued/:id/reissue", admin, (req, res, next) => {
    const { name, rollNumber, reason } = req.body ?? {};
    if (
      !boundedText(name, 160) ||
      !boundedText(rollNumber, 64) ||
      !boundedText(reason, 500)
    ) {
      res.status(400).json({
        error:
          "Enter a name, roll number and correction reason (up to 160, 64 and 500 characters).",
      });
      return;
    }
    const old = db
      .prepare("SELECT * FROM certificates WHERE scope=? AND id=?")
      .get(scope, req.params.id);
    if (!old) {
      res
        .status(404)
        .json({ error: "Certificate not found. Reload the issued list." });
      return;
    }
    const snapshot = JSON.parse(old.snapshot_json);
    const nextId = `FL-${randomUUID()}`;
    const updated = {
      ...snapshot,
      details: {
        ...snapshot.details,
        id: nextId,
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        issuedAt: new Date().toISOString(),
      },
      template: template(old.vendor),
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        "INSERT INTO certificate_history VALUES (?,?,?,?,?,?,?,?,?)",
      ).run(
        old.id,
        scope,
        old.user_id,
        old.vendor,
        old.snapshot_json,
        nextId,
        reason.trim(),
        res.locals.certificateUser.id,
        Date.now(),
      );
      db.prepare(
        "UPDATE certificates SET id=?,snapshot_json=?,created_at=? WHERE scope=? AND id=?",
      ).run(nextId, JSON.stringify(updated), Date.now(), scope, old.id);
      db.exec("COMMIT");
      res.json({ details: updated.details });
    } catch (error) {
      db.exec("ROLLBACK");
      next(error);
    }
  });
  router
    .route("/:vendor")
    .all((req, res, next) => {
      if (!["fortigate", "paloalto"].includes(req.params.vendor)) {
        res.status(400).json({ error: "Unknown vendor." });
        return;
      }
      next();
    })
    .get(async (req, res, next) => {
      try {
        const user = res.locals.certificateUser;
        const vendor = req.params.vendor as CertificateVendor;
        const old = db
          .prepare(
            "SELECT snapshot_json FROM certificates WHERE scope=? AND user_id=? AND vendor=?",
          )
          .get(scope, user.id, vendor);
        if (old) {
          const snapshot = JSON.parse(old.snapshot_json);
          res.json({
            ...snapshot,
            issued: true,
            svg: renderCertificate(snapshot.template, snapshot.details),
          });
          return;
        }
        const state = await eligibility(req, user, vendor);
        res.json(state);
      } catch (error) {
        next(error);
      }
    })
    .post(async (req, res, next) => {
      try {
        const user = res.locals.certificateUser;
        const vendor = req.params.vendor as CertificateVendor;
        const old = db
          .prepare(
            "SELECT snapshot_json FROM certificates WHERE scope=? AND user_id=? AND vendor=?",
          )
          .get(scope, user.id, vendor);
        if (old) {
          const snapshot = JSON.parse(old.snapshot_json);
          res.json({
            ...snapshot,
            issued: true,
            svg: renderCertificate(snapshot.template, snapshot.details),
          });
          return;
        }
        const state = await eligibility(req, user, vendor);
        if (!state.eligible) {
          res.status(409).json({
            ...state,
            error:
              "Complete the remaining verified tasks and add your roll number before issuing a certificate.",
          });
          return;
        }
        const details: CertificateDetails = {
          id: `FL-${randomUUID()}`,
          name: user.name,
          rollNumber: state.rollNumber!,
          vendor,
          issuedAt: new Date().toISOString(),
        };
        const snapshot = {
          eligible: true,
          issued: true,
          evidenceSource: "server-observed-practice",
          details,
          template: template(vendor),
          requiredTaskIds: state.requiredTaskIds,
        };
        db.prepare(
          "INSERT OR IGNORE INTO certificates VALUES (?,?,?,?,?,?)",
        ).run(
          details.id,
          scope,
          user.id,
          vendor,
          JSON.stringify(snapshot),
          Date.now(),
        );
        const stored = JSON.parse(
          db
            .prepare(
              "SELECT snapshot_json FROM certificates WHERE scope=? AND user_id=? AND vendor=?",
            )
            .get(scope, user.id, vendor).snapshot_json,
        );
        res.status(201).json({
          ...stored,
          svg: renderCertificate(stored.template, stored.details),
        });
      } catch (error) {
        next(error);
      }
    });
  async function eligibility(
    req: Parameters<typeof academyRequest>[0],
    user: any,
    vendor: CertificateVendor,
  ) {
    const progress = academy
      ? (await academyRequest(req, `/integrations/fortisim/progress/${vendor}`))
          .completed
      : accounts.progress(user.id, vendor);
    if (
      !Array.isArray(progress) ||
      progress.some((id) => typeof id !== "string")
    )
      throw new Error("Progress service returned invalid completion data.");
    const requiredTaskIds = [
      ...COMPLETION_TASKS[vendor],
      ...content
        .catalog()
        .filter((module) => module.vendor === vendor)
        .flatMap((module) => module.lessons.map((lesson) => lesson.id)),
    ];
    const completed = new Set(progress);
    const verified = new Set(
      evidence.verified(user.id, vendor, requiredTaskIds),
    );
    const remaining = requiredTaskIds.filter(
      (id) => !completed.has(id) || !verified.has(id),
    );
    const rollNumber = academy
      ? user.rollNumber
      : db
          .prepare(
            "SELECT roll_number FROM certificate_roll_numbers WHERE scope=? AND user_id=?",
          )
          .get(scope, user.id)?.roll_number;
    return {
      eligible: !remaining.length && !!rollNumber,
      issued: false,
      completed: requiredTaskIds.filter((id) => completed.has(id)).length,
      verified: requiredTaskIds.filter(
        (id) => completed.has(id) && verified.has(id),
      ).length,
      required: requiredTaskIds.length,
      remaining: remaining.length,
      needsRollNumber: !rollNumber,
      rollNumber,
      requiredTaskIds,
    };
  }
  return router;
}
function boundedText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    !!value.trim() &&
    value.length <= max &&
    !/[\x00-\x1f]/.test(value)
  );
}

import type { Request, Response } from "express";
import type { ContentStore } from "../content/store";
import type { PlatformStore } from "../platform/store";
import { requestUser } from "../platform/auth";
import { migrate } from "../db/migrations";

export type CompletionMethod = "configuration" | "knowledge-check" | "reading";
export function identityScope(academy: boolean) {
  return academy ? `academy:${process.env.ACADEMY_ORIGIN}` : "standalone";
}
export class CompletionEvidence {
  constructor(
    private content: ContentStore,
    readonly scope: string,
  ) {
    migrate(content.db, "completion_evidence", [
      {
        version: 1,
        name: "Server-observed practice completion",
        sql: `CREATE TABLE completion_evidence (
      scope TEXT NOT NULL,user_id TEXT NOT NULL,vendor TEXT NOT NULL,task_id TEXT NOT NULL,
      method TEXT NOT NULL,version TEXT NOT NULL,recorded_at INTEGER NOT NULL,
      PRIMARY KEY(scope,user_id,vendor,task_id));`,
      },
    ]);
  }
  version(vendor: string, taskId: string): string {
    if (!taskId.startsWith("custom-")) return "builtin-v1";
    return this.content.completionVersion(taskId);
  }
  record(
    userId: string,
    vendor: string,
    taskId: string,
    method: CompletionMethod,
  ) {
    const version = this.version(vendor, taskId);
    this.content.db
      .prepare(
        `INSERT INTO completion_evidence VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(scope,user_id,vendor,task_id) DO UPDATE SET method=excluded.method,version=excluded.version,recorded_at=excluded.recorded_at`,
      )
      .run(this.scope, userId, vendor, taskId, method, version, Date.now());
  }
  verified(
    userId: string,
    vendor: string,
    required: readonly string[],
  ): string[] {
    const rows = this.content.db
      .prepare(
        "SELECT task_id,version FROM completion_evidence WHERE scope=? AND user_id=? AND vendor=?",
      )
      .all(this.scope, userId, vendor);
    return required.filter((id) =>
      rows.some(
        (row: { task_id: string; version: string }) =>
          row.task_id === id && row.version === this.version(vendor, id),
      ),
    );
  }
}
export function attachCompletionRecorder(
  req: Request,
  res: Response,
  accounts: PlatformStore,
  evidence: CompletionEvidence,
  academy: boolean,
) {
  const user = academy ? res.locals.academyUser : requestUser(req, accounts);
  res.locals.completionOwner = user
    ? `${evidence.scope}:${user.id}`
    : undefined;
  res.locals.recordCompletion = (
    vendor: string,
    taskId: string,
    method: CompletionMethod,
  ) => {
    if (!user || !accounts.isCompletionTask(vendor, taskId)) return;
    evidence.record(user.id, vendor, taskId, method);
    if (!academy) accounts.mergeProgress(user.id, vendor, [taskId]);
  };
}
export function recordPassed(
  res: Response,
  vendor: string,
  taskId: string,
  passed: boolean,
  method: CompletionMethod = "configuration",
) {
  if (passed) res.locals.recordCompletion?.(vendor, taskId, method);
}

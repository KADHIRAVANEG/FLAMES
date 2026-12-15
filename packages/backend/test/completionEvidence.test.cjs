const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { createApp } = require("../dist/app");
const { PlatformStore } = require("../dist/platform/store");
const { ContentStore } = require("../dist/content/store");
const {
  CompletionEvidence,
  identityScope,
} = require("../dist/progress/evidence");
const { hideAnswer, checkAnswer } = require("../dist/services/questionStore");

test("server routing checks record authenticated completion, reject failures, and do not trust progress imports", async () => {
  const saved = { ...process.env };
  Object.assign(process.env, {
    PLATFORM_MODE: "standalone",
    AUTH_REQUIRED: "false",
  });
  const accounts = new PlatformStore(":memory:"),
    content = new ContentStore(":memory:");
  const alice = accounts.createUser("a@school.invalid", "Alice", "unused"),
    bob = accounts.createUser("b@school.invalid", "Bob", "unused");
  accounts.createSession(alice.id, "alice-evidence", Date.now() + 60000);
  accounts.createSession(bob.id, "bob-evidence", Date.now() + 60000);
  const server = createApp(accounts, content).listen(0);
  await once(server, "listening");
  const base = `http://localhost:${server.address().port}`;
  const evidence = new CompletionEvidence(content, identityScope(false));
  const task = "routing-static-01";
  const request = async (path, body, cookie = "alice-evidence") => {
    const response = await fetch(base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: "fortisim_session=" + cookie } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
  const config = [
    {
      id: "route-1",
      destination: "0.0.0.0/0",
      gateway: "192.168.1.254",
      interfaceName: "port1",
      distance: 10,
    },
  ];
  try {
    assert.equal(
      (await request("/api/account/progress/fortigate", { completed: [task] }))
        .status,
      200,
    );
    assert.deepEqual(evidence.verified(alice.id, "fortigate", [task]), []);
    assert.equal(
      (
        await request("/api/routing-submissions/" + task + "/grade", {
          config: [],
        })
      ).body.success,
      false,
    );
    assert.deepEqual(evidence.verified(alice.id, "fortigate", [task]), []);
    assert.equal(
      (await request("/api/routing-submissions/" + task + "/grade", { config }))
        .body.success,
      true,
    );
    assert.deepEqual(evidence.verified(alice.id, "fortigate", [task]), [task]);
    assert.deepEqual(evidence.verified(bob.id, "fortigate", [task]), []);
    assert.equal(
      (
        await request("/api/routing-submissions/" + task + "/grade", {
          config: config.map((row) => ({ ...row, distance: "bad" })),
        })
      ).status,
      400,
    );
    const q = hideAnswer(
      { question: "Choose", choices: ["A", "B", "C", "D"], correctIndex: 0 },
      {
        owner: "standalone:" + alice.id,
        vendor: "fortigate",
        taskId: "web-server-access-01",
      },
    );
    assert.equal(
      (
        await request(
          "/api/knowledge-check/answer",
          { questionId: q.questionId, selectedIndex: 0 },
          "bob-evidence",
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await request("/api/knowledge-check/answer", {
          questionId: q.questionId,
          selectedIndex: 0,
        })
      ).body.correct,
      true,
    );
    assert.deepEqual(
      evidence.verified(alice.id, "fortigate", ["web-server-access-01"]),
      ["web-server-access-01"],
    );
    assert.equal(
      (
        await request("/api/knowledge-check/answer", {
          questionId: q.questionId,
          selectedIndex: 0,
        })
      ).status,
      400,
    );
  } finally {
    await new Promise((r) => server.close(r));
    accounts.close();
    content.close();
    process.env = saved;
  }
});
test("evidence follows published exercise versions and Academy origin scopes", () => {
  const content = new ContentStore(":memory:");
  try {
    const id = "custom-" + randomUUID();
    let draft = content.create("fortigate", "Evidence lab");
    const exercise = {
      schemaVersion: 1,
      family: "ports",
      starterConfig: [{ portId: "port1", zone: "unassigned" }],
      referenceConfig: [{ portId: "port1", zone: "LAN" }],
      checks: [
        {
          id: "zone",
          description: "Assigned zone",
          type: "field",
          target: "port1",
          field: "zone",
          operator: "equals",
          expected: "LAN",
        },
      ],
    };
    draft = content.save(
      draft.module.id,
      {
        ...draft.module,
        lessons: [
          {
            id,
            kind: "configuration",
            title: "Lab",
            summary: "Configure",
            body: "Assign the zone",
            minutes: 10,
            level: "Foundation",
            tasks: [],
            configurationExercise: exercise,
          },
        ],
      },
      draft.revision,
    );
    draft = content.publish(draft.module.id, draft.revision);
    const a = new CompletionEvidence(content, "academy:https://a.invalid"),
      b = new CompletionEvidence(content, "academy:https://b.invalid");
    a.record("1", "fortigate", id, "configuration");
    assert.deepEqual(a.verified("1", "fortigate", [id]), [id]);
    assert.deepEqual(b.verified("1", "fortigate", [id]), []);
    const changed = structuredClone(draft.module);
    changed.lessons[0].configurationExercise.checks[0].expected = "WAN";
    changed.lessons[0].configurationExercise.referenceConfig[0].zone = "WAN";
    draft = content.save(draft.module.id, changed, draft.revision);
    content.publish(draft.module.id, draft.revision);
    assert.deepEqual(a.verified("1", "fortigate", [id]), []);
  } finally {
    content.close();
  }
});
test("questions bind the server task and vendor and cannot be claimed by another course", () => {
  const q = hideAnswer(
    { question: "Question", choices: ["A", "B", "C", "D"], correctIndex: 0 },
    { owner: "alice", vendor: "fortigate", taskId: "routing-static-01" },
  );
  let credited;
  assert.throws(
    () => checkAnswer(q.questionId, 0, { owner: "alice", vendor: "paloalto" }),
    /another session/,
  );
  assert.equal(
    checkAnswer(
      q.questionId,
      0,
      { owner: "alice", vendor: "fortigate" },
      (binding) => (credited = binding.taskId),
    ),
    true,
  );
  assert.equal(credited, "routing-static-01");
});

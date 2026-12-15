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
const engine = require("@fortisim/engine");
test("authored reading and configuration grading record the owning student and current published version", async () => {
  const saved = { ...process.env };
  Object.assign(process.env, {
    PLATFORM_MODE: "standalone",
    AUTH_REQUIRED: "false",
  });
  const accounts = new PlatformStore(":memory:"),
    content = new ContentStore(":memory:");
  const user = accounts.createUser(
    "student@school.invalid",
    "Student",
    "unused",
  );
  accounts.createSession(user.id, "grade-evidence", Date.now() + 60000);
  let draft = content.create("paloalto", "Evidence");
  const readId = "custom-" + randomUUID(),
    configId = "custom-" + randomUUID();
  draft = content.save(
    draft.module.id,
    {
      ...draft.module,
      lessons: [
        {
          id: readId,
          kind: "reading",
          title: "Reading",
          summary: "Read it",
          body: "Review zones",
          minutes: 5,
          level: "Foundation",
          tasks: [],
        },
        {
          id: configId,
          kind: "configuration",
          title: "Port",
          summary: "Assign",
          body: "Assign uplink",
          minutes: 5,
          level: "Foundation",
          tasks: [],
          configurationExercise: {
            schemaVersion: 1,
            family: "pan-ports",
            starterConfig: [
              { id: "ethernet1/1", zone: "unassigned", label: "Uplink" },
            ],
            referenceConfig: [
              { id: "ethernet1/1", zone: "Untrust", label: "Uplink" },
            ],
            checks: [
              {
                id: "uplink",
                description: "Assign uplink",
                type: "field",
                target: "ethernet1/1",
                field: "zone",
                operator: "equals",
                expected: "Untrust",
              },
            ],
          },
        },
      ],
    },
    draft.revision,
  );
  content.publish(draft.module.id, draft.revision);
  const server = createApp(accounts, content).listen(0);
  await once(server, "listening");
  const base = `http://localhost:${server.address().port}`;
  const evidence = new CompletionEvidence(content, identityScope(false));
  async function post(path, body, cookie = true) {
    const response = await fetch(base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: "fortisim_session=grade-evidence" } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    assert.equal(
      (await post("/api/content/lessons/" + readId + "/grade", { answers: [] }))
        .body.overallPassed,
      true,
    );
    assert.deepEqual(evidence.verified(user.id, "paloalto", [readId]), [
      readId,
    ]);
    const exercise = content.publicConfigurationExercise(configId);
    assert.equal(
      (
        await post(
          "/api/content/lessons/" + configId + "/configuration/grade",
          {
            config: [{ id: "ethernet1/1", zone: "Untrust", label: "Uplink" }],
            version: exercise.version,
          },
        )
      ).body.overallPassed,
      true,
    );
    assert.deepEqual(evidence.verified(user.id, "paloalto", [configId]), [
      configId,
    ]);
    assert.equal(
      (
        await post(
          "/api/content/lessons/" + configId + "/configuration/grade",
          { config: [], version: "stale" },
        )
      ).status,
      409,
    );
    // A read acknowledged as a guest does not create a record for some supplied user ID.
    await post(
      "/api/content/lessons/" + readId + "/grade",
      { answers: [], userId: "someone-else" },
      false,
    );
    assert.deepEqual(
      evidence.verified("someone-else", "paloalto", [readId]),
      [],
    );
  } finally {
    await new Promise((r) => server.close(r));
    accounts.close();
    content.close();
    process.env = saved;
  }
});
test("native PAN interfaces and physical ports are graded on the server and recorded for the signed-in student", async () => {
  const saved = { ...process.env };
  Object.assign(process.env, {
    PLATFORM_MODE: "standalone",
    AUTH_REQUIRED: "false",
  });
  const accounts = new PlatformStore(":memory:"),
    content = new ContentStore(":memory:");
  const user = accounts.createUser(
    "pan@school.invalid",
    "PAN student",
    "unused",
  );
  accounts.createSession(user.id, "pan-native", Date.now() + 60000);
  const server = createApp(accounts, content).listen(0);
  await once(server, "listening");
  const base = `http://localhost:${server.address().port}`;
  const evidence = new CompletionEvidence(content, identityScope(false));
  const post = async (taskId, config) => {
    const response = await fetch(base + "/api/pan/grade/" + taskId, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: "fortisim_session=pan-native",
      },
      body: JSON.stringify({ config }),
    });
    return { status: response.status, body: await response.json() };
  };
  try {
    const ports = [
      ...Array.from({ length: 8 }, (_, index) => ({
        id: "ethernet1/" + (index + 1),
        zone: index === 0 ? "Untrust" : index === 1 ? "Trust" : "unassigned",
      })),
      { id: "management", zone: "Management" },
    ];
    assert.equal((await post("pan-port-01", ports)).body.overallPassed, true);
    assert.deepEqual(evidence.verified(user.id, "paloalto", ["pan-port-01"]), [
      "pan-port-01",
    ]);
    assert.equal((await post("pan-port-02", ports)).body.overallPassed, false);
    assert.deepEqual(
      evidence.verified(user.id, "paloalto", ["pan-port-02"]),
      [],
    );
    assert.equal(
      (
        await post(
          "pan-port-01",
          ports.map((row) =>
            row.id === "management" ? { ...row, zone: "Trust" } : row,
          ),
        )
      ).body.overallPassed,
      false,
    );
    const ifaces = [
      {
        id: "ethernet1/1",
        type: "layer3",
        zone: "Untrust",
        ip: "203.0.113.1/30",
      },
      { id: "ethernet1/2", type: "layer3", zone: "Trust", ip: "10.0.0.1/24" },
      { id: "management", type: "management", zone: "—", ip: "192.168.1.1/24" },
    ];
    assert.equal((await post("pan-iface-01", ifaces)).body.overallPassed, true);
    assert.deepEqual(evidence.verified(user.id, "paloalto", ["pan-iface-01"]), [
      "pan-iface-01",
    ]);
    assert.equal(
      (await post("pan-iface-01", [...ifaces, ifaces[0]])).status,
      400,
    );
  } finally {
    await new Promise((r) => server.close(r));
    accounts.close();
    content.close();
    process.env = saved;
  }
});

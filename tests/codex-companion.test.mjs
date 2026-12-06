import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { parseArgs, splitRawArgumentString } from "../scripts/lib/args.mjs";
import { createBrokerEndpoint, parseBrokerEndpoint } from "../scripts/lib/broker-endpoint.mjs";
import { binaryAvailable, resolveCommandInvocation } from "../scripts/lib/process.mjs";
import { renderBrokerReport, renderReviewResult, renderSetupReport, renderTaskResult } from "../scripts/lib/render.mjs";
import { listJobs, resolveStateDir, upsertJob } from "../scripts/lib/state.mjs";

test("createBrokerEndpoint handles win32 named pipes and POSIX unix sockets cleanly", () => {
  const winEndpoint = createBrokerEndpoint("C:\\Temp\\cxc-abc123", "win32");
  assert.equal(winEndpoint, "pipe:\\\\.\\pipe\\cxc-abc123-codex-app-server");
  assert.deepEqual(parseBrokerEndpoint(winEndpoint), {
    kind: "pipe",
    path: "\\\\.\\pipe\\cxc-abc123-codex-app-server"
  });

  const unixEndpoint = createBrokerEndpoint("/tmp/cxc-abc123", "linux");
  assert.equal(unixEndpoint, "unix:/tmp/cxc-abc123/broker.sock");
  assert.deepEqual(parseBrokerEndpoint(unixEndpoint), {
    kind: "unix",
    path: "/tmp/cxc-abc123/broker.sock"
  });
});

test("resolveCommandInvocation unwraps npm .cmd shims directly to node on Windows", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cxc-proc-test-"));
  try {
    const jsDir = path.join(tmpDir, "node_modules", "@demo", "tool", "bin");
    fs.mkdirSync(jsDir, { recursive: true });
    const jsPath = path.join(jsDir, "tool.js");
    fs.writeFileSync(jsPath, "console.log('ok');\n", "utf8");

    const cmdPath = path.join(tmpDir, "demo-tool.cmd");
    fs.writeFileSync(
      cmdPath,
      '@ECHO off\r\n"%_prog%" "%dp0%\\node_modules\\@demo\\tool\\bin\\tool.js" %*\r\n',
      "utf8"
    );

    const resolved = resolveCommandInvocation("demo-tool", ["--version"], {
      platform: "win32",
      env: { PATH: tmpDir }
    });

    assert.equal(resolved.shell, false);
    assert.equal(resolved.command, process.execPath);
    assert.deepEqual(resolved.args, [jsPath, "--version"]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("resolveCommandInvocation falls back to cmd.exe with shell:false for generic .cmd files", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cxc-bat-test-"));
  try {
    const cmdPath = path.join(tmpDir, "plain-tool.cmd");
    fs.writeFileSync(cmdPath, "@echo hello\r\n", "utf8");

    const resolved = resolveCommandInvocation("plain-tool", ["arg with spaces"], {
      platform: "win32",
      env: { PATH: tmpDir, ComSpec: "C:\\Windows\\System32\\cmd.exe" }
    });

    assert.equal(resolved.shell, false);
    assert.equal(resolved.windowsVerbatimArguments, true);
    assert.equal(resolved.command, "C:\\Windows\\System32\\cmd.exe");
    assert.deepEqual(resolved.args.slice(0, 3), ["/d", "/s", "/c"]);
    assert.match(resolved.args[3], /plain-tool\.cmd/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("binaryAvailable detects node and npm cleanly and handles missing binaries gracefully", () => {
  const nodeCheck = binaryAvailable("node", ["--version"]);
  assert.equal(nodeCheck.available, true);
  assert.match(nodeCheck.detail, /^v\d+/);

  const npmCheck = binaryAvailable("npm", ["--version"]);
  assert.equal(npmCheck.available, true);
  assert.match(npmCheck.detail, /^\d+\.\d+\.\d+/);

  const missingCheck = binaryAvailable("definitely-missing-codex-binary-xyz", ["--version"]);
  assert.equal(missingCheck.available, false);

  const codexCheck = binaryAvailable("codex", ["--version"]);
  if (codexCheck.available) {
    assert.match(codexCheck.detail, /codex/i);
  }
});

test("state storage isolates workspaces under CODEX_COMPANION_DATA", () => {
  const tmpData = fs.mkdtempSync(path.join(os.tmpdir(), "cxc-data-"));
  const tmpWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), "cxc-ws-"));
  const prev = process.env.CODEX_COMPANION_DATA;
  process.env.CODEX_COMPANION_DATA = tmpData;
  try {
    const stateDir = resolveStateDir(tmpWorkspace);
    assert.ok(stateDir.startsWith(path.join(tmpData, "state")));

    upsertJob(tmpWorkspace, {
      id: "task-test-1",
      kind: "task",
      status: "completed",
      summary: "smoke check"
    });

    const jobs = listJobs(tmpWorkspace);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].id, "task-test-1");
  } finally {
    if (prev === undefined) {
      delete process.env.CODEX_COMPANION_DATA;
    } else {
      process.env.CODEX_COMPANION_DATA = prev;
    }
    fs.rmSync(tmpData, { recursive: true, force: true });
    fs.rmSync(tmpWorkspace, { recursive: true, force: true });
  }
});

test("args parser handles quoted strings and flags cleanly", () => {
  const tokens = splitRawArgumentString('--cwd "C:/My Repo" --model spark --write "fix the bug"');
  const parsed = parseArgs(tokens, {
    valueOptions: ["cwd", "model"],
    booleanOptions: ["write"]
  });
  assert.equal(parsed.options.cwd, "C:/My Repo");
  assert.equal(parsed.options.model, "spark");
  assert.equal(parsed.options.write, true);
  assert.deepEqual(parsed.positionals, ["fix the bug"]);
});

test("renderers emit clean Antigravity-formatted output", () => {
  const taskOut = renderTaskResult(
    { rawOutput: "Fixed null check.", touchedFiles: ["src/a.js"] },
    { threadId: "thr_123" }
  );
  assert.match(taskOut, /Fixed null check\./);
  assert.match(taskOut, /Touched files: src\/a\.js/);
  assert.match(taskOut, /codex resume thr_123/);

  const brokerOut = renderBrokerReport({
    action: "status",
    running: true,
    endpoint: "pipe:\\\\.\\pipe\\demo",
    pid: 42,
    detail: "Shared Codex broker is running."
  });
  assert.match(brokerOut, /# Codex Companion Broker/);
  assert.match(brokerOut, /Running: yes/);

  const reviewOut = renderReviewResult(
    {
      parsed: {
        verdict: "needs-attention",
        summary: "Found race condition.",
        findings: [
          {
            severity: "high",
            title: "Stale cache write",
            body: "Concurrent requests overwrite newer data.",
            file: "src/cache.js",
            line_start: 10,
            line_end: 22,
            confidence: 0.9,
            recommendation: "Use atomic CAS."
          }
        ],
        next_steps: ["Add locking test."]
      },
      parseError: null,
      rawOutput: ""
    },
    { reviewLabel: "Adversarial Review", targetLabel: "working tree diff" }
  );
  assert.match(reviewOut, /\[high\] Stale cache write \(src\/cache\.js:10-22\)/);

  const setupOut = renderSetupReport({
    ready: true,
    node: { detail: "v26.13.0" },
    npm: { detail: "11.20.0" },
    codex: { detail: "codex-cli 0.174.0" },
    auth: { detail: "ChatGPT login active" },
    sessionRuntime: { label: "direct startup" },
    reviewGateEnabled: false,
    actionsTaken: [],
    nextSteps: []
  });
  assert.match(setupOut, /Status: ready/);
});

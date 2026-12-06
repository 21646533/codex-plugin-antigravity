import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const DIRECT_WIN_BINARIES = new Set(["node", "node.exe", "git", "git.exe", "taskkill", "taskkill.exe", "cmd", "cmd.exe"]);

function quoteCmdArg(value) {
  const str = String(value);
  if (str.length === 0) {
    return '""';
  }
  if (!/[\s"&|<>^()%!]/.test(str)) {
    return str;
  }
  return `"${str.replace(/"/g, '\\"')}"`;
}

function resolveNpmCmdShim(cmdFilePath) {
  try {
    const content = fs.readFileSync(cmdFilePath, "utf8");
    const cmdDir = path.dirname(cmdFilePath);
    const patterns = [
      /"(?:%dp0%|%~dp0)[\\/]([^"\r\n]+\.(?:c|m)?js)"\s+%\*/i,
      /(?:%dp0%|%~dp0)[\\/]([^\s"\r\n]+\.(?:c|m)?js)\s+%\*/i
    ];
    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match?.[1]) {
        const jsPath = path.resolve(cmdDir, match[1].replace(/\\/g, "/"));
        if (fs.existsSync(jsPath)) {
          return jsPath;
        }
      }
    }
  } catch {
    // Ignore unreadable shim files and fall back to cmd.exe.
  }
  return null;
}

function searchPathOnWindows(command, env = process.env) {
  const pathValue = env?.PATH ?? env?.Path ?? process.env.PATH ?? process.env.Path ?? "";
  const dirs = pathValue.split(";").map((entry) => entry.trim().replace(/^"|"$/g, "")).filter(Boolean);
  const ext = path.extname(command).toLowerCase();
  const candidates = ext ? [command] : [`${command}.exe`, `${command}.com`, `${command}.cmd`, `${command}.bat`];

  for (const dir of dirs) {
    for (const candidate of candidates) {
      const fullPath = path.join(dir, candidate);
      if (fs.existsSync(fullPath)) {
        return fullPath;
      }
    }
  }
  return null;
}

/**
 * Resolves a command + argv into a safe `shell: false` spawn descriptor.
 * On Windows, unwraps npm `.cmd` shims directly to `node.exe <entry.js>` to
 * eliminate cmd.exe overhead, argument-quoting hazards, and Node [DEP0190].
 */
export function resolveCommandInvocation(command, args = [], options = {}) {
  const platform = options.platform ?? process.platform;
  if (platform !== "win32" || options.shell === false) {
    return { command, args, shell: false, windowsVerbatimArguments: false };
  }

  const normalizedName = String(command ?? "").trim();
  if (!normalizedName) {
    return { command, args, shell: false, windowsVerbatimArguments: false };
  }

  if (DIRECT_WIN_BINARIES.has(normalizedName.toLowerCase())) {
    return { command: normalizedName, args, shell: false, windowsVerbatimArguments: false };
  }

  let resolvedPath = null;
  if (/[\\/]/.test(normalizedName)) {
    resolvedPath = fs.existsSync(normalizedName) ? normalizedName : null;
  } else {
    resolvedPath = searchPathOnWindows(normalizedName, options.env);
  }

  if (!resolvedPath) {
    return { command: normalizedName, args, shell: false, windowsVerbatimArguments: false };
  }

  const resolvedExt = path.extname(resolvedPath).toLowerCase();
  if (resolvedExt === ".exe" || resolvedExt === ".com") {
    return { command: resolvedPath, args, shell: false, windowsVerbatimArguments: false };
  }

  if (resolvedExt === ".cmd" || resolvedExt === ".bat") {
    const jsEntry = resolveNpmCmdShim(resolvedPath);
    if (jsEntry) {
      return {
        command: process.execPath,
        args: [jsEntry, ...args],
        shell: false,
        windowsVerbatimArguments: false
      };
    }

    const comspec = options.env?.ComSpec ?? process.env.ComSpec ?? "cmd.exe";
    const cmdLine = [quoteCmdArg(resolvedPath), ...args.map(quoteCmdArg)].join(" ");
    return {
      command: comspec,
      args: ["/d", "/s", "/c", `"${cmdLine}"`],
      shell: false,
      windowsVerbatimArguments: true
    };
  }

  return { command: resolvedPath, args, shell: false, windowsVerbatimArguments: false };
}

export function runCommand(command, args = [], options = {}) {
  const invocation = resolveCommandInvocation(command, args, {
    env: options.env,
    shell: options.shell
  });

  const result = spawnSync(invocation.command, invocation.args, {
    cwd: options.cwd,
    env: options.env,
    encoding: "utf8",
    input: options.input,
    maxBuffer: options.maxBuffer,
    stdio: options.stdio ?? "pipe",
    shell: invocation.shell,
    windowsHide: true,
    windowsVerbatimArguments: invocation.windowsVerbatimArguments
  });

  return {
    command,
    args,
    status: result.status ?? 0,
    signal: result.signal ?? null,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    error: result.error ?? null
  };
}

export function runCommandChecked(command, args = [], options = {}) {
  const result = runCommand(command, args, options);
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(formatCommandFailure(result));
  }
  return result;
}

export function binaryAvailable(command, versionArgs = ["--version"], options = {}) {
  const result = runCommand(command, versionArgs, options);
  if (result.error && /** @type {NodeJS.ErrnoException} */ (result.error).code === "ENOENT") {
    return { available: false, detail: "not found" };
  }
  if (result.error) {
    return { available: false, detail: result.error.message };
  }
  if (result.status !== 0) {
    const detail = result.stderr.trim() || result.stdout.trim() || `exit ${result.status}`;
    return { available: false, detail };
  }
  return { available: true, detail: result.stdout.trim() || result.stderr.trim() || "ok" };
}

function looksLikeMissingProcessMessage(text) {
  return /not found|no running instance|cannot find|does not exist|no such process/i.test(text);
}

export function terminateProcessTree(pid, options = {}) {
  if (!Number.isFinite(pid)) {
    return { attempted: false, delivered: false, method: null };
  }

  const platform = options.platform ?? process.platform;
  const runCommandImpl = options.runCommandImpl ?? runCommand;
  const killImpl = options.killImpl ?? process.kill.bind(process);

  if (platform === "win32") {
    const result = runCommandImpl("taskkill", ["/PID", String(pid), "/T", "/F"], {
      cwd: options.cwd,
      env: options.env,
      shell: false
    });

    if (!result.error && result.status === 0) {
      return { attempted: true, delivered: true, method: "taskkill", result };
    }

    const combinedOutput = `${result.stderr}\n${result.stdout}`.trim();
    if (!result.error && looksLikeMissingProcessMessage(combinedOutput)) {
      return { attempted: true, delivered: false, method: "taskkill", result };
    }

    if (result.error?.code === "ENOENT") {
      try {
        killImpl(pid);
        return { attempted: true, delivered: true, method: "kill" };
      } catch (error) {
        if (error?.code === "ESRCH") {
          return { attempted: true, delivered: false, method: "kill" };
        }
        throw error;
      }
    }

    if (result.error) {
      throw result.error;
    }

    throw new Error(formatCommandFailure(result));
  }

  try {
    killImpl(-pid, "SIGTERM");
    return { attempted: true, delivered: true, method: "process-group" };
  } catch (error) {
    if (error?.code !== "ESRCH") {
      try {
        killImpl(pid, "SIGTERM");
        return { attempted: true, delivered: true, method: "process" };
      } catch (innerError) {
        if (innerError?.code === "ESRCH") {
          return { attempted: true, delivered: false, method: "process" };
        }
        throw innerError;
      }
    }

    return { attempted: true, delivered: false, method: "process-group" };
  }
}

export function formatCommandFailure(result) {
  const parts = [`${result.command} ${result.args.join(" ")}`.trim()];
  if (result.signal) {
    parts.push(`signal=${result.signal}`);
  } else {
    parts.push(`exit=${result.status}`);
  }
  const stderr = (result.stderr || "").trim();
  const stdout = (result.stdout || "").trim();
  if (stderr) {
    parts.push(stderr);
  } else if (stdout) {
    parts.push(stdout);
  }
  return parts.join(": ");
}

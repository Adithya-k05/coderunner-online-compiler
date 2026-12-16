import { LANGUAGES, truncateOutput } from "./languages.js";

const PAIZA_BASE_URL = "https://paiza.io";
const WANDBOX_BASE_URL = "https://wandbox.org/api";
const REQUEST_TIMEOUT_MS = 25_000;

let wandboxCompilerCache = null;
let wandboxCompilerCacheAt = 0;

function result({
  status,
  stdout = "",
  stderr = "",
  exitCode = null,
  timeSec = null,
  memoryBytes = null,
  provider,
  message
}) {
  const out = truncateOutput(stdout);
  const err = truncateOutput(stderr);

  return {
    status,
    stdout: out.text,
    stderr: err.text,
    exitCode,
    timeSec,
    memoryBytes,
    provider,
    message,
    truncated: out.truncated || err.truncated
  };
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
      }
    });

    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Execution service returned invalid JSON (HTTP ${response.status}).`);
    }

    if (!response.ok) {
      const detail = data?.error || data?.message || response.statusText;
      throw new Error(`Execution service error (HTTP ${response.status}): ${detail}`);
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function normalizePaizaDetails(details) {
  const buildStdout = details.build_stdout || "";
  const buildStderr = details.build_stderr || "";
  const stdout = details.stdout || "";
  const stderr = details.stderr || "";
  const exitCode = toNumberOrNull(details.exit_code);
  const timeSec = toNumberOrNull(details.time);
  const memoryBytes = toNumberOrNull(details.memory);

  if (details.build_result && details.build_result !== "success") {
    return result({
      status: "compile_error",
      stdout: buildStdout,
      stderr: buildStderr || buildStdout || stderr,
      exitCode: exitCode ?? 1,
      timeSec,
      memoryBytes,
      provider: "Paiza.IO",
      message: "Compilation failed — see the compiler messages below."
    });
  }

  if (details.result === "timeout") {
    return result({
      status: "timeout",
      stdout,
      stderr,
      exitCode,
      timeSec,
      memoryBytes,
      provider: "Paiza.IO",
      message: "Time limit exceeded — the program was stopped by the sandbox."
    });
  }

  if (details.result !== "success" || (exitCode !== null && exitCode !== 0)) {
    return result({
      status: "runtime_error",
      stdout,
      stderr: stderr || buildStderr,
      exitCode,
      timeSec,
      memoryBytes,
      provider: "Paiza.IO",
      message:
        exitCode === null
          ? "Program failed while running."
          : `Program exited with a non-zero status (exit code ${exitCode}).`
    });
  }

  return result({
    status: "success",
    stdout,
    stderr,
    exitCode: exitCode ?? 0,
    timeSec,
    memoryBytes,
    provider: "Paiza.IO",
    message: "Program finished successfully."
  });
}

async function runWithPaiza({ language, code, stdin }) {
  const apiKey = process.env.PAIZA_API_KEY || "guest";
  const config = LANGUAGES[language];

  const created = await fetchJson(`${PAIZA_BASE_URL}/runners/create`, {
    method: "POST",
    body: JSON.stringify({
      source_code: code,
      language: config.paiza,
      input: stdin,
      longpoll: true,
      longpoll_timeout: 10,
      api_key: apiKey
    })
  });

  if (!created.id) {
    throw new Error("Paiza.IO did not return a runner id.");
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < REQUEST_TIMEOUT_MS) {
    const statusUrl = new URL(`${PAIZA_BASE_URL}/runners/get_status`);
    statusUrl.searchParams.set("id", created.id);
    statusUrl.searchParams.set("api_key", apiKey);

    const status = await fetchJson(statusUrl);
    if (status.status === "completed") break;
    if (status.status && status.status !== "running") {
      throw new Error(`Paiza.IO runner ended with status: ${status.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const detailsUrl = new URL(`${PAIZA_BASE_URL}/runners/get_details`);
  detailsUrl.searchParams.set("id", created.id);
  detailsUrl.searchParams.set("api_key", apiKey);

  const details = await fetchJson(detailsUrl);
  if (details.status && details.status !== "completed") {
    throw new Error("Paiza.IO did not finish the program in time.");
  }

  return normalizePaizaDetails(details);
}

async function getWandboxCompiler(language) {
  const now = Date.now();
  if (!wandboxCompilerCache || now - wandboxCompilerCacheAt > 60 * 60 * 1000) {
    wandboxCompilerCache = await fetchJson(`${WANDBOX_BASE_URL}/list.json`);
    wandboxCompilerCacheAt = now;
  }

  const config = LANGUAGES[language];
  const candidates = wandboxCompilerCache.filter(
    (compiler) => compiler.language === config.wandboxLanguage
  );

  for (const pattern of config.wandboxPatterns) {
    const match = candidates.find((compiler) => pattern.test(compiler.name));
    if (match) return match.name;
  }

  if (candidates[0]) return candidates[0].name;
  throw new Error(`Wandbox has no available compiler for ${config.label}.`);
}

export function normalizeWandboxResult(data) {
  const compilerOutput = data.compiler_output || "";
  const compilerError = data.compiler_error || "";
  const programOutput = data.program_output || "";
  const programError = data.program_error || "";
  const exitCode = toNumberOrNull(data.status);

  if (compilerError && !programOutput && exitCode !== 0) {
    return result({
      status: "compile_error",
      stdout: compilerOutput,
      stderr: compilerError,
      exitCode: exitCode ?? 1,
      provider: "Wandbox",
      message: "Compilation failed — see the compiler messages below."
    });
  }

  if (data.signal) {
    return result({
      status: "runtime_error",
      stdout: programOutput,
      stderr: programError || `Program stopped by signal ${data.signal}.`,
      exitCode,
      provider: "Wandbox",
      message: `Program stopped by signal ${data.signal}.`
    });
  }

  if (exitCode !== 0) {
    return result({
      status: "runtime_error",
      stdout: programOutput,
      stderr: programError || compilerError,
      exitCode,
      provider: "Wandbox",
      message:
        exitCode === null
          ? "Program failed while running."
          : `Program exited with a non-zero status (exit code ${exitCode}).`
    });
  }

  return result({
    status: "success",
    stdout: programOutput,
    stderr: programError || compilerError,
    exitCode: 0,
    provider: "Wandbox",
    message: "Program finished successfully."
  });
}

async function runWithWandbox({ language, code, stdin }) {
  const compiler = await getWandboxCompiler(language);

  // Wandbox saves Java code under a generated file name, so a public class
  // declaration can fail there even though it is valid in Main.java.
  const source =
    language === "java"
      ? code.replace(/\bpublic\s+(?=(?:final\s+)?class\s+)/, "")
      : code;

  const data = await fetchJson(`${WANDBOX_BASE_URL}/compile.json`, {
    method: "POST",
    body: JSON.stringify({
      compiler,
      code: source,
      stdin,
      save: false
    })
  });

  return normalizeWandboxResult(data);
}

export async function executeCode(request) {
  try {
    return await runWithPaiza(request);
  } catch (paizaError) {
    try {
      return await runWithWandbox(request);
    } catch (wandboxError) {
      const error = new Error(
        `Code execution services are unavailable. Paiza.IO: ${paizaError.message} Wandbox: ${wandboxError.message}`
      );
      error.code = "EXECUTION_SERVICE_UNAVAILABLE";
      throw error;
    }
  }
}

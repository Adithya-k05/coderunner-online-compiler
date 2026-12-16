import assert from "node:assert/strict";
import test from "node:test";

import {
  normalizePaizaDetails,
  normalizeWandboxResult
} from "../lib/execute.js";
import { validateRunRequest } from "../lib/languages.js";

test("validateRunRequest accepts all supported languages", () => {
  for (const language of ["c", "cpp", "java", "python", "csharp"]) {
    const result = validateRunRequest({
      language,
      code: "print('hello')",
      stdin: "20 22"
    });
    assert.equal(result.ok, true, language);
  }
});

test("validateRunRequest rejects unsupported languages and empty code", () => {
  assert.equal(
    validateRunRequest({ language: "ruby", code: "puts 1" }).ok,
    false
  );
  assert.equal(
    validateRunRequest({ language: "python", code: "   " }).ok,
    false
  );
});

test("normalizePaizaDetails reports success", () => {
  const result = normalizePaizaDetails({
    build_result: "success",
    result: "success",
    stdout: "Python OK 42\n",
    stderr: "",
    exit_code: 0,
    time: "0.01",
    memory: "8524000"
  });

  assert.equal(result.status, "success");
  assert.equal(result.stdout, "Python OK 42\n");
  assert.equal(result.exitCode, 0);
  assert.equal(result.memoryBytes, 8524000);
});

test("normalizePaizaDetails reports compile errors", () => {
  const result = normalizePaizaDetails({
    build_result: "failure",
    build_stderr: "error: expected ';'",
    result: "failure",
    stdout: "",
    stderr: "",
    exit_code: 1
  });

  assert.equal(result.status, "compile_error");
  assert.match(result.stderr, /expected/);
});

test("normalizePaizaDetails reports timeouts", () => {
  const result = normalizePaizaDetails({
    build_result: "success",
    result: "timeout",
    stdout: "",
    stderr: "",
    exit_code: null,
    time: "1"
  });

  assert.equal(result.status, "timeout");
});

test("normalizeWandboxResult reports success and runtime errors", () => {
  const success = normalizeWandboxResult({
    status: "0",
    program_output: "Hello\n",
    program_error: "",
    compiler_error: ""
  });
  assert.equal(success.status, "success");

  const failure = normalizeWandboxResult({
    status: "1",
    program_output: "",
    program_error: "ValueError",
    compiler_error: ""
  });
  assert.equal(failure.status, "runtime_error");
});

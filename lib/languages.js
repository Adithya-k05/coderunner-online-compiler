export const LANGUAGES = {
  c: {
    label: "C",
    fileName: "main.c",
    paiza: "c",
    wandboxLanguage: "C",
    wandboxPatterns: [/^gcc-head-c$/, /^gcc-.*-c$/, /^clang-head-c$/]
  },
  cpp: {
    label: "C++",
    fileName: "main.cpp",
    paiza: "cpp",
    wandboxLanguage: "C++",
    wandboxPatterns: [/^gcc-head$/, /^gcc-\d/, /^clang-head$/]
  },
  java: {
    label: "Java",
    fileName: "Main.java",
    paiza: "java",
    wandboxLanguage: "Java",
    wandboxPatterns: [/^openjdk-head$/, /^openjdk-/, /^java/]
  },
  python: {
    label: "Python",
    fileName: "main.py",
    paiza: "python3",
    wandboxLanguage: "Python",
    wandboxPatterns: [/^cpython-head$/, /^cpython-3/]
  },
  csharp: {
    label: "C#",
    fileName: "Program.cs",
    paiza: "csharp",
    wandboxLanguage: "C#",
    wandboxPatterns: [/^mono-head$/, /^mono-/, /^dotnet/]
  }
};

export const LIMITS = {
  maxCodeLength: 50_000,
  maxStdinLength: 10_000,
  maxOutputLength: 100_000
};

export function validateRunRequest(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const { language, code, stdin = "" } = body;

  if (!Object.hasOwn(LANGUAGES, language)) {
    return {
      ok: false,
      error: `Unsupported language. Choose one of: ${Object.keys(LANGUAGES).join(", ")}.`
    };
  }

  if (typeof code !== "string" || code.trim().length === 0) {
    return { ok: false, error: "Code is required." };
  }

  if (code.length > LIMITS.maxCodeLength) {
    return {
      ok: false,
      error: `Code is too large. Maximum length is ${LIMITS.maxCodeLength} characters.`
    };
  }

  if (typeof stdin !== "string") {
    return { ok: false, error: "Stdin must be a string." };
  }

  if (stdin.length > LIMITS.maxStdinLength) {
    return {
      ok: false,
      error: `Stdin is too large. Maximum length is ${LIMITS.maxStdinLength} characters.`
    };
  }

  return { ok: true, value: { language, code, stdin } };
}

export function truncateOutput(value) {
  const text = typeof value === "string" ? value : "";
  if (text.length <= LIMITS.maxOutputLength) {
    return { text, truncated: false };
  }
  return {
    text: `${text.slice(0, LIMITS.maxOutputLength)}\n[Output truncated]`,
    truncated: true
  };
}

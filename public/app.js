const LANGUAGES = {
  c: {
    label: "C",
    fileName: "main.c",
    template: `#include <stdio.h>

int main(void) {
    printf("Hello, World!\\n");
    return 0;
}
`,
    example: `#include <stdio.h>

int main(void) {
    int a, b;
    if (scanf("%d %d", &a, &b) != 2) {
        printf("Please enter two numbers.\\n");
        return 1;
    }
    printf("%d + %d = %d\\n", a, b, a + b);
    return 0;
}
`,
    exampleInput: "20 22"
  },
  cpp: {
    label: "C++",
    fileName: "main.cpp",
    template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    cout << "Hello, World!\\n";
    return 0;
}
`,
    example: `#include <bits/stdc++.h>
using namespace std;

int main() {
    long long a, b;
    if (!(cin >> a >> b)) {
        cout << "Please enter two numbers.\\n";
        return 1;
    }
    cout << a << " + " << b << " = " << a + b << "\\n";
    return 0;
}
`,
    exampleInput: "20 22"
  },
  java: {
    label: "Java",
    fileName: "Main.java",
    template: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}
`,
    example: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        int a = scanner.nextInt();
        int b = scanner.nextInt();
        System.out.println(a + " + " + b + " = " + (a + b));
    }
}
`,
    exampleInput: "20 22"
  },
  python: {
    label: "Python",
    fileName: "main.py",
    template: `print("Hello, World!")
`,
    example: `a, b = map(int, input().split())
print(f"{a} + {b} = {a + b}")
`,
    exampleInput: "20 22"
  },
  csharp: {
    label: "C#",
    fileName: "Program.cs",
    template: `using System;

class Program
{
    static void Main()
    {
        Console.WriteLine("Hello, World!");
    }
}
`,
    example: `using System;

class Program
{
    static void Main()
    {
        string[] parts = Console.ReadLine().Split();
        int a = int.Parse(parts[0]);
        int b = int.Parse(parts[1]);
        Console.WriteLine($"{a} + {b} = {a + b}");
    }
}
`,
    exampleInput: "20 22"
  }
};

const elements = {
  language: document.getElementById("languageSelect"),
  editor: document.getElementById("codeEditor"),
  lineNumbers: document.getElementById("lineNumbers"),
  fileName: document.getElementById("fileName"),
  stdin: document.getElementById("stdinInput"),
  run: document.getElementById("runBtn"),
  example: document.getElementById("exampleBtn"),
  theme: document.getElementById("themeBtn"),
  fontSize: document.getElementById("fontSize"),
  wrap: document.getElementById("wrapToggle"),
  copy: document.getElementById("copyBtn"),
  download: document.getElementById("downloadBtn"),
  reset: document.getElementById("resetBtn"),
  clearInput: document.getElementById("clearInputBtn"),
  clearOutput: document.getElementById("clearOutputBtn"),
  clearHistory: document.getElementById("clearHistoryBtn"),
  status: document.getElementById("statusBar"),
  meta: document.getElementById("metaBar"),
  stdout: document.getElementById("stdoutOutput"),
  stderr: document.getElementById("stderrOutput"),
  history: document.getElementById("historyList")
};

const STORAGE_PREFIX = "coderunner:";
let currentLanguage = localStorage.getItem(`${STORAGE_PREFIX}language`) || "python";
if (!LANGUAGES[currentLanguage]) currentLanguage = "python";

function storageKey(kind, language = currentLanguage) {
  return `${STORAGE_PREFIX}${kind}:${language}`;
}

function saveCurrent() {
  localStorage.setItem(storageKey("code"), elements.editor.value);
  localStorage.setItem(storageKey("stdin"), elements.stdin.value);
  localStorage.setItem(`${STORAGE_PREFIX}language`, currentLanguage);
}

function loadLanguage(language) {
  currentLanguage = language;
  elements.language.value = language;
  elements.fileName.textContent = LANGUAGES[language].fileName;
  elements.editor.value =
    localStorage.getItem(storageKey("code", language)) ?? LANGUAGES[language].template;
  elements.stdin.value = localStorage.getItem(storageKey("stdin", language)) ?? "";
  updateLineNumbers();
  saveCurrent();
}

function updateLineNumbers() {
  const count = Math.max(1, elements.editor.value.split("\n").length);
  elements.lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join("\n");
  elements.lineNumbers.scrollTop = elements.editor.scrollTop;
}

function setStatus(message, type = "idle") {
  elements.status.textContent = message;
  elements.status.className = `status-bar ${type}`;
}

function formatMemory(bytes) {
  if (bytes === null || bytes === undefined) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderMeta(result) {
  const items = [];
  if (result.provider) items.push(`Provider: ${result.provider}`);
  if (result.exitCode !== null && result.exitCode !== undefined) {
    items.push(`Exit code: ${result.exitCode}`);
  }
  if (result.timeSec !== null && result.timeSec !== undefined) {
    items.push(`Time: ${Math.round(result.timeSec * 1000)} ms`);
  }
  const memory = formatMemory(result.memoryBytes);
  if (memory) items.push(`Memory: ${memory}`);
  if (result.truncated) items.push("Output truncated");

  elements.meta.replaceChildren(
    ...items.map((item) => {
      const span = document.createElement("span");
      span.textContent = item;
      return span;
    })
  );
}

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}history`) || "[]");
  } catch {
    return [];
  }
}

function renderHistory() {
  const history = loadHistory();
  elements.history.replaceChildren();

  if (history.length === 0) {
    const item = document.createElement("li");
    item.className = "empty-history";
    item.textContent = "No runs yet.";
    elements.history.append(item);
    return;
  }

  for (const entry of history.slice(0, 10)) {
    const item = document.createElement("li");
    const left = document.createElement("span");
    const right = document.createElement("span");
    const strong = document.createElement("strong");

    strong.textContent = LANGUAGES[entry.language]?.label || entry.language;
    left.append(strong, document.createTextNode(` · ${entry.status}`));
    right.textContent = new Date(entry.at).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
    item.append(left, right);
    elements.history.append(item);
  }
}

function addHistory(status) {
  const history = loadHistory();
  history.unshift({
    language: currentLanguage,
    status,
    at: new Date().toISOString()
  });
  localStorage.setItem(`${STORAGE_PREFIX}history`, JSON.stringify(history.slice(0, 25)));
  renderHistory();
}

function showMobilePanel(panelName) {
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === panelName);
  });
  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === panelName);
  });
}

async function runCode() {
  saveCurrent();
  elements.run.disabled = true;
  elements.run.textContent = "Running…";
  setStatus(`Compiling and running ${LANGUAGES[currentLanguage].label}…`, "running");
  elements.meta.replaceChildren();
  showMobilePanel("output");

  try {
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: currentLanguage,
        code: elements.editor.value,
        stdin: elements.stdin.value
      })
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Code execution failed.");
    }

    elements.stdout.textContent = result.stdout || "(no stdout)";
    elements.stderr.textContent = result.stderr || "No errors.";
    renderMeta(result);
    setStatus(
      result.message || result.status,
      result.status === "success" ? "success" : "error"
    );
    addHistory(result.status);
  } catch (error) {
    elements.stdout.textContent = "(no stdout)";
    elements.stderr.textContent = error.message;
    setStatus("Could not run the program.", "error");
    addHistory("service_error");
  } finally {
    elements.run.disabled = false;
    elements.run.textContent = "▶ Run";
  }
}

elements.language.addEventListener("change", () => {
  saveCurrent();
  loadLanguage(elements.language.value);
});

elements.editor.addEventListener("input", () => {
  updateLineNumbers();
  saveCurrent();
});

elements.editor.addEventListener("scroll", () => {
  elements.lineNumbers.scrollTop = elements.editor.scrollTop;
});

elements.editor.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runCode();
    return;
  }

  if (event.key === "Tab") {
    event.preventDefault();
    const start = elements.editor.selectionStart;
    const end = elements.editor.selectionEnd;
    elements.editor.setRangeText("    ", start, end, "end");
    updateLineNumbers();
    saveCurrent();
  }
});

elements.stdin.addEventListener("input", saveCurrent);
elements.run.addEventListener("click", runCode);

elements.example.addEventListener("click", () => {
  const config = LANGUAGES[currentLanguage];
  const shouldReplace =
    elements.editor.value.trim() === "" ||
    elements.editor.value === config.template ||
    confirm("Replace the current code and input with the example?");

  if (!shouldReplace) return;
  elements.editor.value = config.example;
  elements.stdin.value = config.exampleInput;
  updateLineNumbers();
  saveCurrent();
  showMobilePanel("editor");
});

elements.reset.addEventListener("click", () => {
  if (!confirm(`Reset ${LANGUAGES[currentLanguage].label} code to the starter template?`)) return;
  elements.editor.value = LANGUAGES[currentLanguage].template;
  updateLineNumbers();
  saveCurrent();
});

elements.copy.addEventListener("click", async () => {
  await navigator.clipboard.writeText(elements.editor.value);
  elements.copy.textContent = "Copied";
  setTimeout(() => {
    elements.copy.textContent = "Copy";
  }, 1400);
});

elements.download.addEventListener("click", () => {
  const blob = new Blob([elements.editor.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = LANGUAGES[currentLanguage].fileName;
  link.click();
  URL.revokeObjectURL(url);
});

elements.clearInput.addEventListener("click", () => {
  elements.stdin.value = "";
  saveCurrent();
});

elements.clearOutput.addEventListener("click", () => {
  elements.stdout.textContent = "Program output will appear here.";
  elements.stderr.textContent = "No errors.";
  elements.meta.replaceChildren();
  setStatus("Ready to run.");
});

elements.clearHistory.addEventListener("click", () => {
  localStorage.removeItem(`${STORAGE_PREFIX}history`);
  renderHistory();
});

elements.fontSize.addEventListener("input", () => {
  const size = `${elements.fontSize.value}px`;
  elements.editor.style.fontSize = size;
  elements.lineNumbers.style.fontSize = size;
  localStorage.setItem(`${STORAGE_PREFIX}fontSize`, elements.fontSize.value);
});

elements.wrap.addEventListener("change", () => {
  elements.editor.classList.toggle("wrap", elements.wrap.checked);
  localStorage.setItem(`${STORAGE_PREFIX}wrap`, String(elements.wrap.checked));
});

elements.theme.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = nextTheme;
  elements.theme.textContent = nextTheme === "dark" ? "☀ Theme" : "☾ Theme";
  localStorage.setItem(`${STORAGE_PREFIX}theme`, nextTheme);
});

document.querySelectorAll("[data-tab]").forEach((button) => {
  button.addEventListener("click", () => showMobilePanel(button.dataset.tab));
});

const savedTheme = localStorage.getItem(`${STORAGE_PREFIX}theme`);
if (savedTheme === "light" || savedTheme === "dark") {
  document.documentElement.dataset.theme = savedTheme;
  elements.theme.textContent = savedTheme === "dark" ? "☀ Theme" : "☾ Theme";
}

const savedFontSize = localStorage.getItem(`${STORAGE_PREFIX}fontSize`);
if (savedFontSize) {
  elements.fontSize.value = savedFontSize;
  elements.editor.style.fontSize = `${savedFontSize}px`;
  elements.lineNumbers.style.fontSize = `${savedFontSize}px`;
}

elements.wrap.checked = localStorage.getItem(`${STORAGE_PREFIX}wrap`) === "true";
elements.editor.classList.toggle("wrap", elements.wrap.checked);

loadLanguage(currentLanguage);
renderHistory();

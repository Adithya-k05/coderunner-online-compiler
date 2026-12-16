import assert from "node:assert/strict";

import { executeCode } from "../lib/execute.js";

const programs = {
  c: `#include <stdio.h>
int main(void) {
    int a, b;
    if (scanf("%d %d", &a, &b) != 2) return 1;
    printf("C OK %d\\n", a + b);
    return 0;
}`,
  cpp: `#include <bits/stdc++.h>
using namespace std;
int main() {
    long long a, b;
    if (!(cin >> a >> b)) return 1;
    cout << "C++ OK " << a + b << "\\n";
    return 0;
}`,
  java: `import java.util.Scanner;
public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        int a = scanner.nextInt();
        int b = scanner.nextInt();
        System.out.println("Java OK " + (a + b));
    }
}`,
  python: `a, b = map(int, input().split())
print(f"Python OK {a + b}")`,
  csharp: `using System;
class Program
{
    static void Main()
    {
        string[] parts = Console.ReadLine().Split();
        int a = int.Parse(parts[0]);
        int b = int.Parse(parts[1]);
        Console.WriteLine($"C# OK {a + b}");
    }
}`
};

for (const [language, code] of Object.entries(programs)) {
  const result = await executeCode({
    language,
    code,
    stdin: "20 22\n"
  });

  assert.equal(result.status, "success", `${language}: ${result.stderr}`);
  assert.match(result.stdout, /OK 42/);
  console.log(`${language}: ${result.stdout.trim()} via ${result.provider}`);
}

const compileError = await executeCode({
  language: "c",
  code: '#include <stdio.h>\nint main(void) { printf("missing semicolon\\n") return 0; }',
  stdin: ""
});
assert.equal(compileError.status, "compile_error");
console.log("compile error: correctly reported");

const runtimeError = await executeCode({
  language: "python",
  code: "raise ValueError('test runtime error')",
  stdin: ""
});
assert.equal(runtimeError.status, "runtime_error");
console.log("runtime error: correctly reported");

const timeout = await executeCode({
  language: "python",
  code: "while True:\n    pass",
  stdin: ""
});
assert.equal(timeout.status, "timeout");
console.log("timeout: correctly reported");

console.log("All live execution tests passed.");

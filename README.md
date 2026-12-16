# CodeRunner — Online Compiler

CodeRunner is a responsive OnlineGDB-style web compiler for **C, C++, Java, Python and C#**. Write code, provide stdin, run it in a sandbox, and inspect stdout, stderr/compiler messages, exit code, execution time and memory.

## Features

- C, C++, Java, Python and C# support
- Starter template and stdin example for every language
- Code editor with line numbers and Tab indentation
- Ctrl/Cmd + Enter to run
- Separate stdin and output panels
- Stdout, stderr/compiler messages, exit code, time and memory
- Dark/light themes, adjustable font size and line-wrap toggle
- Copy code, download source file and reset template
- Per-language autosave in browser storage
- Recent run history
- Responsive mobile layout with Editor/Input/Output tabs
- Request validation, output limits and a simple per-IP rate limit
- Paiza.IO execution with Wandbox as an automatic fallback

## Tech stack

- HTML, CSS and vanilla JavaScript for the frontend
- Node.js 18+ standard library for the server — no npm dependencies
- Paiza.IO sandboxed execution API
- Wandbox sandboxed execution API as fallback

## Run locally

Requirements: Node.js 18 or newer and an internet connection for the execution services.

```bash
git clone <your-repository-url>
cd coderunner-online-compiler
npm start
```

Open <http://localhost:3000>.

No `npm install` is required because the project has no dependencies.

### Optional environment variables

Copy `.env.example` values into your hosting provider or shell environment:

```bash
PORT=3000
HOST=0.0.0.0
PAIZA_API_KEY=guest
```

The server does not automatically load a `.env` file; set these variables in your shell or deployment platform.

## Tests

Run unit tests:

```bash
npm test
```

Run live tests against the execution services. This checks all five languages with stdin, plus compile-error, runtime-error and timeout handling:

```bash
npm run test:live
```

## API

### `GET /api/health`

Returns service status and supported language keys.

### `POST /api/run`

Request:

```json
{
  "language": "python",
  "code": "a, b = map(int, input().split())\nprint(a + b)",
  "stdin": "20 22"
}
```

Supported `language` values:

- `c`
- `cpp`
- `java`
- `python`
- `csharp`

Example response:

```json
{
  "status": "success",
  "stdout": "42\n",
  "stderr": "",
  "exitCode": 0,
  "timeSec": 0.01,
  "memoryBytes": 8524000,
  "provider": "Paiza.IO",
  "message": "Program finished successfully.",
  "truncated": false
}
```

Possible statuses are `success`, `compile_error`, `runtime_error` and `timeout`.

## Java and C# notes

- Keep the Java public class named `Main`.
- The C# starter template uses a `Program` class with a `Main` method.

## Security and limits

User code is not executed by the Node.js server itself. It is sent to Paiza.IO or Wandbox, which run it in their sandboxed environments. Do not paste passwords, API keys or other secrets into programs.

The guest execution tier stops long-running programs at its sandbox time limit, at about one second of CPU time. Code, stdin and output sizes are limited, and run requests are rate-limited per IP address.

For a production deployment, use your own execution-service credentials where required, add authentication if the compiler should not be public, and consider self-hosting a sandboxed execution engine such as Judge0 or Piston.

## Project structure

```text
.
├── lib/
│   ├── execute.js       # Paiza.IO/Wandbox execution and result normalisation
│   └── languages.js     # Language configuration and request validation
├── public/
│   ├── app.js           # Browser UI logic
│   ├── index.html       # Page structure
│   └── styles.css       # Responsive styling and themes
├── scripts/
│   └── live-execution.mjs
├── test/
│   └── execute.test.js  # Unit tests
├── package.json
└── server.js            # Static server and /api/run endpoint
```

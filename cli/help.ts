/**
 * [WHO]: printHelp(), the full static reference shared by both help paths
 * [FROM]: chalk and config constants, without runtime or tool initialization
 * [TO]: cli.ts fast path and cli/args.ts compatibility export
 * [HERE]: cli/help.ts - options, examples and environment variables
 */
import chalk from "chalk";
import { APP_NAME, CONFIG_DIR_NAME, ENV_AGENT_DIR } from "../config.js";

export function printHelp(): void {
	console.log(`${chalk.bold(APP_NAME)} - AI coding assistant with read, bash, edit, write tools

${chalk.bold("Usage:")}
  ${APP_NAME} [options] [@files...] [messages...]

${chalk.bold("Commands:")}
  ${APP_NAME} evolve init|configure|start|stop|status|run|install-service|launch
  ${APP_NAME} install <source> [-l]    Install extension source and add to settings
  ${APP_NAME} remove <source> [-l]     Remove extension source from settings
  ${APP_NAME} update [source]          Update installed extensions (skips pinned sources)
  ${APP_NAME} list                     List installed extensions from settings
  ${APP_NAME} config                   Open TUI to enable/disable package resources
  ${APP_NAME} migrate                  Migrate data from legacy ~/.catui/~/.catui to ~/.catui
  ${APP_NAME} <command> --help         Show help for commands

${chalk.bold("Options:")}
  --provider <name>              Provider name
  --cwd <dir>                    Working directory to use for project-local discovery
  --model <pattern>              Model pattern or ID (supports "provider/id" and optional ":<thinking>")
  --api-key <key>                API key (defaults to env vars)
  --system-prompt <text>         System prompt (default: coding assistant prompt)
  --append-system-prompt <text>  Append text or file contents to the system prompt
  --mode <mode>                  Output mode: text (default), json, or rpc
  --print, -p                    Non-interactive mode: process prompt and exit
  --stdin-context                Attach piped data to the first instruction, preserving whitespace
  --output-schema <file>         Require final JSON matching a JSON Schema file (implies print)
  --print-loop-result            In text print mode, write final loop result JSON to stderr
  --print-transcript             In text print mode, write tool-call transcript NDJSON to stderr
  --fail-on-agent-error          In print mode, exit non-zero when any prompt ends in an error
  --fail-on-tool-denial          In print mode, exit non-zero when tools were denied
  --agent-loop <framework>       Override loop framework: standard or weak-model-compatible (both run the unified loop)
  --max-turns-per-prompt <n>     Stop a prompt after n assistant turns
  --max-tool-calls-per-prompt <n> Stop a prompt after n tool calls
  --max-tool-concurrency <n>     Max concurrent safe tool calls in compatible loop
  --max-tool-result-batch-size-chars <n> Max aggregate tool result chars per turn
  --output-token-budget <n>      Continue when final output is below n tokens
  --output-token-budget-threshold <n> Continuation threshold ratio in (0,1], default loop policy
  --output-token-budget-continuations <n> Max output-budget continuations
  --max-output-token-recovery-attempts <n> Max recovery turns after output-token stops
  --max-model-error-recovery-attempts <n> Max in-loop model error recoveries
  --max-stop-hook-continuations <n> Max stop-hook validation continuations
  --continue, -c                 Continue previous session
  --resume, -r                   Select a session to resume
  --session <path>               Use specific session file
  --recover-session <src> <dest> Copy the valid prefix to a new .jsonl file offline and exit
  --session-dir <dir>            Directory for session storage and lookup
  --no-session                   Don't save session (ephemeral)
  --models <patterns>            Comma-separated model patterns for Ctrl+P cycling
                                 Supports globs (anthropic/*, *sonnet*) and fuzzy matching
  --permission <profile>         Limit execution to read-only, workspace-write, or ask
  --reset-session-policy         Explicitly replace restrictions for --session with this invocation's limits
  --memory <mode>                Long-term memory: auto (default), read-only or off
  --memory-scope <scope>         Store memory per agent (default) or project
  --mcp-startup <mode>           Choose eager or lazy MCP discovery and connection
  --tool-loading <mode>          Choose eager (default), auto, or deferred tool schemas
  --no-tools                     Start with no base tools. Extensions may still provide tools
  --tools <tools>                Select base tools only. Use --permission to limit execution
                                 Available: read, bash, edit, write, grep, find, ls, time
  --thinking <level>             Set thinking level: off, minimal, low, medium, high, xhigh
  --extension, -e <path>         Load an extension file (can be used multiple times)
  --no-extensions, -ne           Skip extension discovery. Bundled and explicit -e paths still load
  --skill <path>                 Load a skill file or directory (can be used multiple times)
  --no-skills, -ns               Disable skills discovery and loading
  --prompt-template <path>       Load a prompt template file or directory (can be used multiple times)
  --no-prompt-templates, -np     Disable prompt template discovery and loading
  --theme <path>                 Load a theme file or directory (can be used multiple times)
  --no-themes                    Disable theme discovery and loading
  --export <file>                Export session file to HTML and exit
  --list-models [search]         List available models (with optional fuzzy search)
  --refresh-models               Refresh remote model lists via discovery (use with --list-models)
  --verbose                      Force verbose startup (overrides quietStartup setting)
  --offline                      Disable startup network operations (same as CATUI_OFFLINE=1)
  --no-mcp                       Disable MCP (Model Context Protocol) tools
  --acp                         Run as ACP Agent (for editor integration)
  --serve                       Remote serve mode: HTTP + WebSocket server for mobile/browser clients
  --port <n>                    Port for serve mode (default: 8787)
  --host <addr>                 Bind address for serve mode (default: 0.0.0.0)
  --tunnel                      With --serve: spawn a cloudflared quick tunnel for external access
  --token <value>               With --serve: fixed pairing token (default: random per run; for unattended setups behind frp)
  --advertise <url>             With --serve: WebSocket endpoint put into the QR/deep link (e.g. ws://frp-host:8787/ws)
  --agent <id>                  Multi-Agent: Select a specific agent by ID (default: "default")
  --help, -h                     Show this help
  --version, -v                  Show version number

Extensions can register additional flags (e.g., --plan from plan-mode extension).

${chalk.bold("Examples:")}
  # Interactive mode
  ${APP_NAME}

  # Interactive mode with initial prompt
  ${APP_NAME} "List all .ts files in src/"

  # Include files in initial message
  ${APP_NAME} @prompt.md @image.png "What color is the sky?"

  # Non-interactive mode (process and exit)
  ${APP_NAME} -p "List all .ts files in src/"

  # Multiple messages (interactive)
  ${APP_NAME} "Read package.json" "What dependencies do we have?"

  # Continue previous session
  ${APP_NAME} --continue "What did we discuss?"

  # Use different model
  ${APP_NAME} --provider openai --model gpt-4o-mini "Help me refactor this code"

  # Use model with provider prefix (no --provider needed)
  ${APP_NAME} --model openai/gpt-4o "Help me refactor this code"

  # Use model with thinking level shorthand
  ${APP_NAME} --model sonnet:high "Solve this complex problem"

  # Limit model cycling to specific models
  ${APP_NAME} --models claude-sonnet,claude-haiku,gpt-4o

  # Limit to a specific provider with glob pattern
  ${APP_NAME} --models "github-copilot/*"

  # Cycle models with fixed thinking levels
  ${APP_NAME} --models sonnet:high,haiku:low

  # Start with a specific thinking level
  ${APP_NAME} --thinking high "Solve this complex problem"

  # Review code with a read-only tool policy
  ${APP_NAME} --permission read-only -p "Review the code in src/"

  # Send instructions and a diff in one prompt and validate the final JSON
  git diff | ${APP_NAME} --stdin-context --output-schema review.json -p "Review this diff"

  # Remote serve mode: control Catui from your phone (scan the printed QR code)
  ${APP_NAME} --serve

  # Remote serve mode with an external tunnel (works outside your LAN)
  ${APP_NAME} --serve --tunnel

  # Unattended serve behind frp (fixed token + advertised public endpoint)
  ${APP_NAME} --serve --token my-secret --advertise ws://frp.example.com:8787/ws

  # Export a session file to HTML
  ${APP_NAME} --export ~/${CONFIG_DIR_NAME}/agents/default/sessions/--path--/session.jsonl
  ${APP_NAME} --export session.jsonl output.html

${chalk.bold("Environment Variables:")}
  ANTHROPIC_API_KEY                - Anthropic Claude API key
  ANTHROPIC_OAUTH_TOKEN            - Anthropic OAuth token (alternative to API key)
  OPENAI_API_KEY                   - OpenAI GPT API key
  AZURE_OPENAI_API_KEY             - Azure OpenAI API key
  AZURE_OPENAI_BASE_URL            - Azure OpenAI base URL (https://{resource}.openai.azure.com/openai/v1)
  AZURE_OPENAI_RESOURCE_NAME       - Azure OpenAI resource name (alternative to base URL)
  AZURE_OPENAI_API_VERSION         - Azure OpenAI API version (default: v1)
  AZURE_OPENAI_DEPLOYMENT_NAME_MAP - Azure OpenAI model=deployment map (comma-separated)
  GEMINI_API_KEY                   - Google Gemini API key
  GROQ_API_KEY                     - Groq API key
  CEREBRAS_API_KEY                 - Cerebras API key
  XAI_API_KEY                      - xAI Grok API key
  OPENROUTER_API_KEY               - OpenRouter API key
  AI_GATEWAY_API_KEY               - Vercel AI Gateway API key
  ZAI_API_KEY                      - ZAI API key
  MISTRAL_API_KEY                  - Mistral API key
  MINIMAX_API_KEY                  - MiniMax API key
  KIMI_API_KEY                     - Kimi For Coding API key
  AWS_PROFILE                      - AWS profile for Amazon Bedrock
  AWS_ACCESS_KEY_ID                - AWS access key for Amazon Bedrock
  AWS_SECRET_ACCESS_KEY            - AWS secret key for Amazon Bedrock
  AWS_BEARER_TOKEN_BEDROCK         - Bedrock API key (bearer token)
  AWS_REGION                       - AWS region for Amazon Bedrock (e.g., us-east-1)
  ${`${APP_NAME.toUpperCase()}_CWD`.padEnd(32)} - Working directory override for project-local discovery
  ${ENV_AGENT_DIR.padEnd(32)} - Agent data directory (default: ~/${CONFIG_DIR_NAME}/agents/default)
  CATUI_PACKAGE_DIR                   - Override package directory (for Nix/Guix store paths)
  CATUI_OFFLINE                       - Disable startup network operations when set to 1/true/yes
  CATUI_TOOLS_DOWNLOAD_TIMEOUT_MS     - Timeout in ms for downloading fd/ripgrep (default: 60000)
  CATUI_SHARE_VIEWER_URL              - Base URL for /share command (default: https://catui.dev/session/)
  CATUI_AI_ANTIGRAVITY_VERSION        - Override Antigravity User-Agent version (e.g., 1.23.0)

${chalk.bold("Available base tools:")}
  read   - Read file contents
  bash   - Execute bash commands
  edit   - Edit files with find/replace
  write  - Write files (creates/overwrites)
  grep   - Search file contents
  find   - Find files by glob pattern
  ls     - List directory contents
  time   - Read the current time
`);
}

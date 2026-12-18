import * as vscode from 'vscode';
import { TextDecoder } from 'util';

const SECRET_KEY = 'onboardr.anthropicKey';

const EXCLUDE =
  '**/{node_modules,.git,dist,build,out,.next,venv,.venv,__pycache__,target,coverage,.idea,.vscode}/**';

const KEY_FILE_PATTERNS = [
  /^readme(\.\w+)?$/i,
  /^package\.json$/,
  /^requirements\.txt$/,
  /^pyproject\.toml$/,
  /^go\.mod$/,
  /^cargo\.toml$/i,
  /^pom\.xml$/,
  /^build\.gradle(\.kts)?$/,
  /^gemfile$/i,
  /^composer\.json$/,
  /^dockerfile$/i,
  /^docker-compose\.ya?ml$/i,
  /^makefile$/i,
];

const output = vscode.window.createOutputChannel('Onboardr');

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('onboardr.setApiKey', () => setApiKey(context)),
    vscode.commands.registerCommand('onboardr.clearApiKey', () => clearApiKey(context)),
    vscode.commands.registerCommand('onboardr.generateGuide', () => generateGuide(context))
  );
}

export function deactivate() {}

async function setApiKey(context: vscode.ExtensionContext): Promise<string | undefined> {
  const key = await vscode.window.showInputBox({
    prompt: 'Paste your Anthropic API key (stored securely in VS Code)',
    password: true,
    ignoreFocusOut: true,
  });
  if (!key) {
    return undefined;
  }
  await context.secrets.store(SECRET_KEY, key.trim());
  vscode.window.showInformationMessage('Onboardr: API key saved.');
  return key.trim();
}

async function clearApiKey(context: vscode.ExtensionContext) {
  await context.secrets.delete(SECRET_KEY);
  vscode.window.showInformationMessage('Onboardr: API key cleared.');
}

interface ScanResult {
  paths: string[];
  tree: string;
  keyPaths: string[];
  keyContents: string;
}

async function scanProject(root: vscode.Uri): Promise<ScanResult> {
  const files = await vscode.workspace.findFiles('**/*', EXCLUDE, 3000);
  const paths = files.map((f) => vscode.workspace.asRelativePath(f, false)).sort();

  const MAX_TREE_LINES = 500;
  let tree = paths.slice(0, MAX_TREE_LINES).join('\n');
  if (paths.length > MAX_TREE_LINES) {
    tree += `\n... (+${paths.length - MAX_TREE_LINES} more files)`;
  }

  const keyPaths = paths.filter((p) => {
    const parts = p.split('/');
    const name = parts[parts.length - 1];
    return parts.length <= 2 && KEY_FILE_PATTERNS.some((re) => re.test(name));
  });

  const keyContents = await readFiles(root, keyPaths, 6000);
  return { paths, tree, keyPaths, keyContents };
}

async function readFiles(root: vscode.Uri, relPaths: string[], maxChars: number): Promise<string> {
  const decoder = new TextDecoder('utf-8');
  const parts: string[] = [];

  for (const rel of relPaths) {
    try {
      const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(root, rel));
      let text = decoder.decode(bytes);
      if (text.length > maxChars) {
        text = text.slice(0, maxChars) + '\n... (truncated)';
      }
      parts.push(`--- ${rel} ---\n${text}`);
    } catch {}
  }
  return parts.join('\n\n');
}

async function generateGuide(context: vscode.ExtensionContext) {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    vscode.window.showWarningMessage('Onboardr: open a project folder first.');
    return;
  }

  let apiKey = await context.secrets.get(SECRET_KEY);
  if (!apiKey) {
    apiKey = await setApiKey(context);
    if (!apiKey) {
      return;
    }
  }

  const scan = await scanProject(folder.uri);

  output.clear();
  output.appendLine(`Files found: ${scan.paths.length}`);
  output.appendLine(`Key files found: ${scan.keyPaths.join(', ') || '(none)'}`);
  output.appendLine('\n===== FILE TREE =====');
  output.appendLine(scan.tree);
  output.appendLine('\n===== KEY FILE CONTENTS =====');
  output.appendLine(scan.keyContents);
  output.show();

  vscode.window.showInformationMessage(
    `Onboardr: scanned ${scan.paths.length} files, found ${scan.keyPaths.length} key files.`
  );
}
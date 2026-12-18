import * as vscode from 'vscode';

const SECRET_KEY = 'onboardr.anthropicKey';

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


async function generateGuide(context: vscode.ExtensionContext) {
  let apiKey = await context.secrets.get(SECRET_KEY);

  if (!apiKey) {
    apiKey = await setApiKey(context);
    if (!apiKey) {
      return; 
    }
  }

  vscode.window.showInformationMessage(
    `Onboardr: API key is ready (${apiKey.length} characters). Next step: scan the project.`
  );
}
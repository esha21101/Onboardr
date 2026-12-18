import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
  const cmd = vscode.commands.registerCommand('onboardr.generateGuide', () => {
    vscode.window.showInformationMessage('Hello from Onboardr!');
  });
  context.subscriptions.push(cmd);
}

export function deactivate() {}
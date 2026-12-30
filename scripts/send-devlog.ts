import 'dotenv/config';
import {
  isDevWorkspaceEnvironment,
  syncDevLogNotification,
} from '../server/devlogNotifier.ts';

async function main() {
  try {
    const force = process.argv.includes('--force');
    if (!force && isDevWorkspaceEnvironment()) {
      console.log('[Dev log] Running inside dev workspace; skipped until live site publish/restart.');
      return;
    }

    const result = await syncDevLogNotification({ source: 'deploy-cli' });
    if (result.sent) {
      console.log(
        `[Dev log] Sent update v${result.version ?? '?'} (${result.hash ?? ''}) to Discord.`
      );
    } else if (result.reason === 'ALREADY_SENT') {
      console.log(
        `[Dev log] Release v${result.version ?? '?'} already sent (${result.hash ?? ''}); skipped.`
      );
    } else if (result.reason === 'WEBHOOK_NOT_CONFIGURED') {
      console.log('[Dev log] DISCORD_DEVLOG_WEBHOOK_URL not configured; skipped cleanly.');
    } else {
      console.log(`[Dev log] Skipped cleanly (${result.reason}).`);
    }
  } catch {
    // Silent fallback: never break build or CI pipeline on webhook failure
  }
}

void main();

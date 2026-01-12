/**
 * serve command - Start the web UI server
 */

import chalk from 'chalk';
import open from 'open';
import {
  runOperationalPreflightChecks,
  loadConfig,
} from '../../lib/index.js';
import { createServer } from '../../server/index.js';

interface ServeOptions {
  port?: string;
  open?: boolean;
}

export async function serveCommand(options: ServeOptions): Promise<void> {
  const cwd = process.cwd();

  // Run pre-flight checks
  const preflight = await runOperationalPreflightChecks(cwd);

  if (!preflight.allPassed) {
    for (const check of preflight.checks) {
      if (!check.passed) {
        console.log(chalk.red(`\n✗ ${check.message}\n`));
      }
    }
    process.exit(1);
  }

  const config = loadConfig(cwd);
  const port = parseInt(options.port || '3210', 10);

  console.log(chalk.bold('\n🎭 Ralph Wiggum UI\n'));
  console.log(chalk.dim('Starting web server...'));

  try {
    const server = createServer(cwd, config);

    server.httpServer.listen(port, () => {
      const url = `http://localhost:${port}`;

      console.log(chalk.green(`\n✓ Server running at ${chalk.cyan(url)}\n`));
      console.log(chalk.dim('  Press Ctrl+C to stop\n'));

      // Open browser if not disabled
      if (options.open !== false) {
        open(url).catch(() => {
          // Ignore errors opening browser
        });
      }
    });

    // Handle graceful shutdown
    const shutdown = async () => {
      console.log(chalk.dim('\n\nShutting down...'));
      await server.close();
      console.log(chalk.green('Server stopped.'));
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.log(chalk.red(`\n✗ Failed to start server: ${message}\n`));
    process.exit(1);
  }
}

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const rootDir = process.cwd();
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');
const setupOnly = process.argv.includes('--setup-only');

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      shell: true,
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} failed with code ${code ?? 'unknown'}`));
    });
    child.on('error', reject);
  });
}

function start(command, args, cwd, label) {
  const child = spawn(command, args, {
    cwd,
    stdio: 'inherit',
    shell: true,
  });
  child.on('exit', (code) => {
    if (code !== 0) {
      console.error(`[${label}] exited with code ${code ?? 'unknown'}`);
    }
  });
  child.on('error', (err) => {
    console.error(`[${label}] failed: ${err.message}`);
  });
  return child;
}

async function ensureInstall(cwd, name) {
  const nodeModules = path.join(cwd, 'node_modules');
  if (existsSync(nodeModules)) {
    console.log(`[setup] ${name} dependencies already installed`);
    return;
  }
  console.log(`[setup] Installing ${name} dependencies...`);
  await run('npm', ['install'], cwd);
}

async function main() {
  if (!existsSync(backendDir) || !existsSync(frontendDir)) {
    throw new Error('Run this command from project root (where backend and frontend folders exist).');
  }

  console.log('[setup] Checking workspace dependencies...');
  await ensureInstall(backendDir, 'backend');
  await ensureInstall(frontendDir, 'frontend');

  console.log('[setup] Syncing database schema (prisma db push)...');
  await run('npx', ['prisma', 'db', 'push', '--skip-generate'], backendDir);

  if (setupOnly) {
    console.log('[done] Setup completed. Use "npm run one-click" to start both apps.');
    return;
  }

  console.log('[start] Launching backend and frontend...');
  const backend = start('npm', ['run', 'start:dev'], backendDir, 'backend');
  const frontend = start('npm', ['run', 'dev'], frontendDir, 'frontend');

  const shutdown = () => {
    backend.kill();
    frontend.kill();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(`[error] ${err.message}`);
  process.exit(1);
});

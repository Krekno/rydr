#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const IS_WINDOWS = process.platform === 'win32';
const WRAPPER = IS_WINDOWS ? 'gradlew.bat' : './gradlew';
const SERVICES = [
  'discovery-service',
  'gateway-service',
  'user-service',
  'rating-service',
  'trip-service',
  'location-service',
  'matching-service',
  'payment-service'
];

const dotEnv = loadDotEnv();
const childEnv = { ...process.env, ...dotEnv };
const children = new Set();

let shuttingDown = false;

function loadDotEnv() {
  const values = {};
  const envFile = path.join(ROOT, '.env');

  if (!fs.existsSync(envFile)) {
    return values;
  }

  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);

  for (let rawLine of lines) {
    let line = rawLine.trim();

    if (!line || line.startsWith('#')) {
      continue;
    }

    if (line.startsWith('export ')) {
      line = line.slice('export '.length).trim();
    }

    const separator = line.indexOf('=');
    if (separator <= 0) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      value = value
        .slice(1, -1)
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    } else if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1);
    }

    values[key] = value;
  }

  return values;
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exitCode = 1;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function spawnGradle(service, task) {
  const cwd = path.join(ROOT, service);
  const wrapper = path.join(cwd, WRAPPER);

  if (!fs.existsSync(cwd)) {
    throw new Error(`Service directory not found: ${cwd}`);
  }

  if (!fs.existsSync(wrapper)) {
    throw new Error(`Gradle wrapper not found: ${wrapper}`);
  }

  const args = [task, '--console=plain', '--no-daemon'];
  const child = IS_WINDOWS
    ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', WRAPPER, ...args], {
        cwd,
        env: childEnv,
        stdio: 'inherit'
      })
    : spawn(WRAPPER, args, {
        cwd,
        env: childEnv,
        stdio: 'inherit'
      });

  children.add(child);
  child.once('close', () => children.delete(child));
  child.once('error', () => children.delete(child));

  return child;
}

function waitForChild(child) {
  return new Promise((resolve) => {
    child.once('error', (error) => {
      console.error(error.message);
      resolve(1);
    });

    child.once('close', (code, signal) => {
      if (code !== null) {
        resolve(code);
      } else {
        resolve(signal ? 1 : 0);
      }
    });
  });
}

function terminateChild(child) {
  if (!child || !child.pid || child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  if (IS_WINDOWS) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true
    });
  } else {
    child.kill('SIGTERM');
    setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
      }
    }, 5000).unref();
  }
}

function shutdown(exitCode = 130) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  process.exitCode = exitCode;

  for (const child of children) {
    terminateChild(child);
  }

  // Do not leave a process behind if a child ignores termination.
  setTimeout(() => process.exit(exitCode), 8000).unref();
}

function checkService(service) {
  if (!service) {
    fail(`Pass -Pservice=<name>. Known services: ${SERVICES.join(', ')}`);
    return false;
  }

  if (!SERVICES.includes(service)) {
    fail(`Unknown service '${service}'. Known services: ${SERVICES.join(', ')}`);
    return false;
  }

  return true;
}

async function runService(service) {
  if (!checkService(service)) {
    return 1;
  }

  console.log(`Starting ${service}...`);
  return waitForChild(spawnGradle(service, 'bootRun'));
}

async function runSequential(task, label, successMessage) {
  const failures = [];

  for (const service of SERVICES) {
    if (shuttingDown) {
      break;
    }

    console.log(`\n${label} ${service}...`);
    const exitCode = await waitForChild(spawnGradle(service, task));

    if (shuttingDown) {
      break;
    }

    if (exitCode !== 0) {
      failures.push(service);
    }
  }

  if (shuttingDown) {
    return 130;
  }

  if (failures.length > 0) {
    console.error(`\nFailed while ${label.toLowerCase()}: ${failures.join(', ')}\n`);
    return 1;
  }

  console.log(`\n${successMessage}\n`);
  return 0;
}

function isHealthy(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });

    request.setTimeout(2000, () => {
      request.destroy();
      resolve(false);
    });

    request.once('error', () => resolve(false));
  });
}

async function waitForDiscovery(child) {
  const healthUrl = 'http://localhost:8761/actuator/health';
  const deadline = Date.now() + 90_000;
  let spawnError = null;

  child.once('error', (error) => {
    spawnError = error;
  });

  while (Date.now() < deadline) {
    if (shuttingDown) {
      return false;
    }

    if (spawnError) {
      console.error(`\nCould not start discovery-service: ${spawnError.message}\n`);
      return false;
    }

    if (child.exitCode !== null || child.signalCode !== null) {
      console.error(
        `\ndiscovery-service exited before it became healthy (code ${
          child.exitCode ?? child.signalCode
        }).\n`
      );
      return false;
    }

    if (await isHealthy(healthUrl)) {
      return true;
    }

    await delay(1000);
  }

  console.error('\ndiscovery-service did not become healthy within 90 seconds.\n');
  return false;
}

async function runAll() {
  console.log('Starting discovery-service...');
  const discovery = spawnGradle('discovery-service', 'bootRun');

  if (!(await waitForDiscovery(discovery))) {
    shutdown(1);
    return 1;
  }

  discovery.once('close', (code) => {
    if (!shuttingDown && code !== 0) {
      console.error(`\ndiscovery-service exited with code ${code}.\n`);
      shutdown(1);
    }
  });

  for (const service of SERVICES.filter((name) => name !== 'discovery-service')) {
    if (shuttingDown) {
      break;
    }

    console.log(`Starting ${service}...`);
    const child = spawnGradle(service, 'bootRun');

    child.once('close', (code) => {
      if (!shuttingDown && code !== 0) {
        console.error(`\n${service} exited with code ${code}.\n`);
        shutdown(1);
      }
    });

    await delay(300);
  }

  if (!shuttingDown) {
    console.log('\nAll backend services started. Press Ctrl+C to stop them.');
    console.log('Infrastructure must be running: ./gradlew infraUp\n');
  }

  return shuttingDown ? 130 : 0;
}

async function main() {
  const [command, argument] = process.argv.slice(2);

  switch (command) {
    case 'runService':
      return runService(argument);
    case 'runAll':
      return runAll();
    case 'testAll':
      return runSequential('test', 'Testing', 'All backend service tests passed.');
    case 'buildAll':
      return runSequential('build', 'Building', 'All backend services built successfully.');
    default:
      fail(
        'Usage: node scripts/run-services.js <runService|runAll|testAll|buildAll> [service]'
      );
      return 1;
  }
}

process.once('SIGINT', () => shutdown(130));
process.once('SIGTERM', () => shutdown(143));

main()
  .then((exitCode) => {
    if (typeof exitCode === 'number' && !shuttingDown) {
      process.exitCode = exitCode;
    }
  })
  .catch((error) => {
    console.error(`\n${error.message}\n`);
    shutdown(1);
  });

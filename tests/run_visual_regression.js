#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const result = spawnSync(process.execPath, [
  require.resolve('@playwright/test/cli'),
  'test',
  'tests/visual_regression.spec.js',
  '--update-snapshots=none'
], { cwd: path.resolve(__dirname, '..'), stdio: 'inherit' });

if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;

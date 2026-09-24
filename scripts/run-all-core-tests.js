const path = require('path');
const fs = require('fs');

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Load .env.local
const envPath = path.resolve(__dirname, '../.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

const createJiti = require('jiti');
const jiti = createJiti(__dirname, {
  alias: {
    '@': path.resolve(__dirname, '../src'),
  },
  interopDefault: true,
  esmResolve: true,
});

async function main() {
  console.log("================ RUNNING CORE SYSTEM & E2E TEST SUITES ================\n");

  const testFiles = [
    'src/lib/__tests__/judgeScoringSync.test.ts',
    'src/lib/__tests__/batchPublishingDecoupled.test.ts',
    'src/lib/__tests__/festTitlesCalculation.test.ts',
    'src/lib/__tests__/prizeAndStandingsProduction.test.ts',
    'src/lib/__tests__/prizeLogic.test.ts',
    'src/lib/__tests__/tieRanking.test.ts',
    'src/lib/__tests__/clashDetection.test.ts',
    'scripts/e2e-competition-lifecycle.ts'
  ];

  let passed = 0;
  let failed = 0;

  for (const relPath of testFiles) {
    const fullPath = path.resolve(__dirname, '..', relPath);
    console.log(`\n▶ [TEST SUITE] ${relPath}`);
    try {
      const mod = jiti(fullPath);
      // If module exports a runner function or default runner, invoke it if needed
      if (typeof mod.runBatchPublishingTests === 'function') {
        await mod.runBatchPublishingTests();
      }
      if (typeof mod.runTests === 'function') {
        await mod.runTests();
      }
      if (typeof mod.runStrictE2ELifecycleTest === 'function') {
        await mod.runStrictE2ELifecycleTest();
      }
      if (typeof mod.runProductionReadinessTests === 'function') {
        await mod.runProductionReadinessTests();
      }
      console.log(`✅ [PASS] ${relPath}`);
      passed++;
    } catch (err) {
      console.error(`❌ [FAIL] ${relPath}:`, err);
      failed++;
    }
  }

  console.log(`\n======================================================`);
  console.log(`TEST SUMMARY: ${passed} Passed, ${failed} Failed out of ${testFiles.length}`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error("Unhandled error running tests:", err);
  process.exit(1);
});

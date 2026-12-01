// Oracle: runs every check in order and stops at the first failure.
// Ends with exactly one line: LIMPIO (exit 0) or NO LIMPIO (exit 1).
// Plain Node instead of a shell script so it behaves the same on Windows and Linux.
import { spawnSync } from "node:child_process";

// next typegen writes .next/types and next-env.d.ts (both git-ignored), which tsconfig.json
// includes. Without it a clean clone fails tsc. See node_modules/next/dist/docs/01-app/03-api-reference/06-cli/next.md.
const STEPS = [
  { name: "tipos de Next (next typegen)", command: "npx next typegen" },
  { name: "tipos (tsc --noEmit)", command: "npx tsc --noEmit" },
  { name: "lint (eslint)", command: "npx eslint" },
  { name: "pruebas (vitest run)", command: "npx vitest run" },
  { name: "build (next build)", command: "npx next build" },
];

// Runs one step, streaming its output. Returns true when it exits with code 0.
function runStep(step) {
  console.log(`\n== ${step.name} ==`);
  const result = spawnSync(step.command, { stdio: "inherit", shell: true });
  if (result.error) {
    console.error(`No se pudo lanzar el paso: ${result.error.message}`);
    return false;
  }
  return result.status === 0;
}

function main() {
  for (const step of STEPS) {
    if (!runStep(step)) {
      console.log(`\nFallo en: ${step.name}`);
      console.log("NO LIMPIO");
      process.exit(1);
    }
  }
  console.log("\nLIMPIO");
  process.exit(0);
}

main();

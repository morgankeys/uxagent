// `npx uxagent design-validator [--strict] [--app <name>]`: the script for the design-validator skill.
// The launcher calls `cli(argv)`, which returns the exit code. `validate()` is the same
// run as a function, for code that wants the findings.
export { cli, validate } from './validate.mjs';

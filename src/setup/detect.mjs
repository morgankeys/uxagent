// What setup finds in a folder on a first run (no `.uxagent/config.json` yet).
import fs from 'node:fs';
import path from 'node:path';
import { AGENT_TOOLS } from '../config/defaults.mjs';
import { PKG_NAME } from './reference.mjs';

const MANIFESTS = ['Cargo.toml', 'Gemfile', 'pyproject.toml', 'requirements.txt', 'go.mod', 'pom.xml', 'build.gradle', 'composer.json', 'Package.swift', 'mix.exs'];
const SOURCE_DIRS = ['src', 'app', 'lib', 'packages', 'apps'];
const AGENT_SIGNS = {
  claude: ['CLAUDE.md', '.claude'],
  cursor: ['.cursor', '.cursorrules'],
  copilot: ['.github/copilot-instructions.md'],
  gemini: ['GEMINI.md', '.gemini'],
  antigravity: ['.agents/rules', '.agent'],
};

// The folders an old prototyping-kit workspace has.
const KIT_SIGNS = ['Agents/skills', 'Docs/Design system'];

// situation:
//   'kit'       a workspace made from the old prototyping-kit template
//   'codebase'  there is code here already: uxagent is installed around it
//   'bare'      nothing but, at most, a git repo and an empty package.json
// agents: the agent tools the folder already shows signs of. source: where its code is.
export function detect(root) {
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  let code = MANIFESTS.some(exists) || SOURCE_DIRS.some(exists);
  if (exists('package.json')) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
      // A package.json that only lists uxagent is what `npm install -D uxagent` leaves in a new folder.
      if (Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).some((dep) => dep !== PKG_NAME)) code = true;
    } catch {
      code = true; // A package.json we cannot read is somebody's work.
    }
  }
  return {
    situation: KIT_SIGNS.every(exists) ? 'kit' : code ? 'codebase' : 'bare',
    agents: AGENT_TOOLS.filter((tool) => AGENT_SIGNS[tool].some(exists)),
    source: ['src', 'app', 'lib'].find(exists) ?? 'src',
  };
}

// Optional: the validator's rules for the editor's Stylelint extension, so design-system
// findings show while editing. In the project's own Stylelint config for the editor, at
// the project root (in VS Code, point `stylelint.configFile` at it), import this file from
// the installed uxagent package:
//
//   import { designSystemConfig } from './node_modules/uxagent/scripts/design-validator/editor-config.mjs';
//   export default designSystemConfig({ extends: ['./stylelint.config.mjs'] });
//
// A project that has customized the validator imports its own version instead, from
// `./.uxagent/customizations/scripts/design-validator/editor-config.mjs`.
// `npx uxagent editor-setup` writes either, and corrects it when run again.
//
// `extends` keeps the editor showing `lint`'s CSS errors too: set it to lint's config
// file. The project root is found from the current folder (the nearest `.uxagent/config.json`),
// or failing that from where this file is installed; pass `root` to name it. `lint` never uses this, and the validator builds the same config
// itself. See /uxagent-editor-setup.
//
// The editor shows findings in stylesheets and style blocks only. Inline styles in JSX
// (`style={{ … }}`) are checked when the validator runs (inline-styles.mjs), not here.
import { findRoot } from 'uxagent/config';
import { designSystemConfig } from './stylelint-config.mjs';

export { designSystemConfig };

// With no options: the design-system rules alone. Outside a uxagent project it is empty.
// An editor may start Stylelint in another folder than the project's, so when the current
// folder is in no project, the one this file is installed in is used.
const root = findRoot() ?? findRoot(import.meta.dirname);
export default root ? designSystemConfig({ root }) : {};

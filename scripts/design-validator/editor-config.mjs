// Optional: the validator's rules for the editor's Stylelint extension, so design-system
// findings show while editing. In the project's own Stylelint config for the editor, at
// the project root (in VS Code, point `stylelint.configFile` at it), import the project's
// copy of this file:
//
//   import { designSystemConfig } from './.uxagent/scripts/design-validator/editor-config.mjs';
//   export default designSystemConfig({ extends: ['./stylelint.config.mjs'] });
//
// `extends` keeps the editor showing `lint`'s CSS errors too: set it to lint's config
// file. The project root is found from the current folder (the nearest `.uxagent/config.json`);
// pass `root` to name it. `lint` never uses this, and the validator builds the same config
// itself. See /uxagent-editor-setup.
//
// The editor shows findings in stylesheets and style blocks only. Inline styles in JSX
// (`style={{ … }}`) are checked when the validator runs (inline-styles.mjs), not here.
import { findRoot } from 'uxagent/config';
import { designSystemConfig } from './stylelint-config.mjs';

export { designSystemConfig };

// With no options: the design-system rules alone. Outside a uxagent project it is empty.
export default findRoot() ? designSystemConfig() : {};

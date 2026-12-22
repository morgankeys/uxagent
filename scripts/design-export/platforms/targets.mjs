// One function per platform. Each returns { files, archives }. Archives are
// { name, format: "zip" | "tgz", files }.
import { EXPORTED_AT } from "../stamp.mjs";
import { tarGz, zipStore } from "./archive.mjs";
import {
  guidelineFolder,
  instructions,
  libraryFiles,
  limitedPrompt,
} from "./model.mjs";

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

function withGuidelines(prefix, guidelines) {
  return Object.fromEntries(Object.entries(guidelines).map(([path, content]) => [`${prefix}${path}`, content]));
}

function lovable(model) {
  const text = limitedPrompt(model, "instructions.md", "Lovable");
  const guidelines = guidelineFolder(model);
  const files = {
    "instructions.md": text,
    ...withGuidelines("guidelines/", guidelines),
    "README.md": lovableReadme(model),
  };
  const archives = [];
  const library = libraryFiles(model);
  if (library) {
    const project = {
      ...library,
      ...withGuidelines(".lovable/rules/", guidelines),
      ".lovable/system.md": text,
      "README.md": `# ${model.name} for Lovable\n\n${model.marker}\n\n\`src/\` is the library. \`src/styles/tokens.css\` holds the tokens. Components are exported from \`src/index.ts\`.\n`,
    };
    Object.assign(files, withGuidelines("project/", project));
    archives.push({ name: `${model.slug}-lovable-design-system.zip`, format: "zip", files: project });
  }
  return { files, archives };
}

function lovableReadme(model) {
  const library = model.components.length
    ? `\n\`${model.slug}-lovable-design-system.zip\` is the library project, present because the component manifest validated. Upload it when creating a Lovable design system: **+** → **Design** → **Use a design system** → **Create design system**, then tell Lovable to keep \`src/\` and \`.lovable/\` as the library source and click **Release version**.\n`
    : "\nNo component zip is included. The inventory has no ported components that passed the checks, so this package is the instructions and guidelines only.\n";
  return `# ${model.name} → Lovable

${model.marker}
${library}
## Instructions (all plans)

1. Open **Project settings** → **Instructions** (or **Workspace settings** → **Instructions**).
2. Paste \`instructions.md\`.

\`guidelines/\` is the same material as separate files. Lovable also reads a top-level \`AGENTS.md\` on every message.
`;
}

function replit(model) {
  const skill = `${model.slug}-design-system`;
  const dir = `.agents/skills/${skill}`;
  const assets = {
    "tokens.css": model.tokensCss,
    "tokens.json": json(model.tokens.map((token) => ({
      name: `--${token.name}`,
      value: token.css ?? token.modes,
    }))),
  };
  for (const component of model.components) {
    assets[`components/${component.file}`] = component.code;
    if (component.css) assets[`components/${component.cssFile}`] = component.css;
  }
  const guidelines = guidelineFolder(model);
  const skillFiles = {
    "SKILL.md": `---
name: ${skill}
description: Apply the ${model.name} design system whenever building or changing UI.
---

# ${model.name}

${model.marker}

Copy \`assets/\` into the project once, then import \`assets/tokens.css\` (or the copied file) before other CSS.

${model.components.length ? `Use these components: ${model.components.map((component) => component.name).join(", ")}.` : "This package has tokens and guidelines. It does not include components."}
`,
    ...withGuidelines("references/", guidelines),
    ...withGuidelines("assets/", assets),
  };
  return {
    files: {
      ...withGuidelines(`${dir}/`, skillFiles),
      "replit.md": `## Design system\n\nThis project uses the ${model.name}. Read \`${dir}/SKILL.md\` before changing UI. Tokens are in \`${dir}/assets/tokens.css\`.\n`,
      "custom-instructions.md": `Always apply the ${model.name}. Read the skill at \`${dir}/\` and use its CSS variables. Do not hardcode colors, font sizes, radii, or spacing.\n`,
      "README.md": `# ${model.name} → Replit

${model.marker}

| Path | What it is |
| --- | --- |
| \`${dir}/\` | Agent skill: instructions, references, and \`assets/\` |
| \`replit.md\` | Block to append to a project's \`replit.md\` |
| \`custom-instructions.md\` | Workspace custom instructions |

Unzip the skill into \`.agents/skills/\` for one project, or add the zip in **Workspace Settings**. For Replit Design, attach \`${model.designMdPath}\` (the \`design-md\` target) as the seed. Replit Design re-derives tokens, so the skill is the copy that carries this project's CSS.

${model.components.length ? "Component source is under `assets/components/` because the manifest validated." : "No component source is included."}
`,
    },
    archives: [{ name: `${skill}-skill.zip`, format: "zip", files: skillFiles }],
  };
}

function bolt(model) {
  const prompt = limitedPrompt(model, "project-prompt.md", "Bolt.new");
  const guidelines = guidelineFolder(model);
  const agent = `This is the ${model.name}. Use the custom properties in tokens.css for color, type, spacing, and radius. Read Guidelines.md first. Do not invent a different palette.\n`;
  const files = {
    "project-prompt.md": prompt,
    "agent-instructions.md": agent,
    ...withGuidelines("guidelines/", guidelines),
  };
  const archives = [];
  const library = libraryFiles(model);
  if (library) {
    const source = { ...library, ...withGuidelines("docs/", guidelines) };
    Object.assign(files, withGuidelines("source/", source), withGuidelines("package/", library));
    archives.push(
      { name: `${model.slug}-design-system-source.zip`, format: "zip", files: source },
      { name: `${model.slug}-design-system-0.0.0.tgz`, format: "tgz", files: library },
    );
  }
  const extra = model.components.length
    ? `The zip and tarball are included. On a Team plan: **+** → **Import your design system** → **Set up myself**, upload the tarball under **NPM** and the zip under **Files**, paste \`agent-instructions.md\`, then **Generate**.\n`
    : "No npm package is included. The design-system docs alone give Bolt a theme. Paste `project-prompt.md` as the first message of a project.\n";
  files["README.md"] = `# ${model.name} → Bolt.new\n\n${model.marker}\n\n${extra}\n\`project-prompt.md\` stays under 10,000 characters. \`agent-instructions.md\` is the import field.\n`;
  return { files, archives };
}

function v0(model) {
  const notes = `${instructions(model)}\nNothing is deprecated.\n`;
  const guidelines = guidelineFolder(model);
  const files = {
    "import-notes.md": notes,
    ...withGuidelines("guidelines/", guidelines),
  };
  const archives = [];
  const library = libraryFiles(model);
  if (library) {
    const registryItems = model.components.map((component) => ({
      name: component.name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase(),
      type: "registry:component",
      title: component.name,
      files: [
        { path: `src/components/${component.file}`, type: "registry:component" },
        ...(component.css ? [{ path: `src/components/${component.cssFile}`, type: "registry:component" }] : []),
      ],
    }));
    const source = {
      ...library,
      ...withGuidelines("docs/", guidelines),
      "registry.json": json({ name: model.slug, items: registryItems }),
    };
    Object.assign(files, withGuidelines("source/", source), withGuidelines("package/", library));
    archives.push(
      { name: `${model.slug}-design-system-source.zip`, format: "zip", files: source },
      { name: `${model.slug}-design-system-0.0.0.tgz`, format: "tgz", files: library },
    );
  }
  const extra = model.components.length
    ? "The source zip includes a shadcn registry of the ported components and no theme item. shadcn color names are not guessed. At v0.app/design-systems, attach the zip and paste `import-notes.md`.\n"
    : `No source zip is included. Paste \`import-notes.md\` with the import, or attach \`${model.designMdPath}\`.\n`;
  files["README.md"] = `# ${model.name} → v0\n\n${model.marker}\n\n${extra}`;
  return { files, archives };
}

function figmaMake(model) {
  const guidelines = guidelineFolder(model);
  const files = { ...withGuidelines("guidelines/", guidelines), "tokens.css": model.tokensCss };
  const archives = [];
  const library = libraryFiles(model);
  if (library) {
    const pkg = { ...library, ...withGuidelines("guidelines/", guidelines) };
    Object.assign(files, withGuidelines("package/", pkg));
    archives.push({ name: `${model.slug}-0.0.0.tgz`, format: "tgz", files: pkg });
  }
  const publish = model.components.length
    ? `\`package/\` is the library plus a copy of the guidelines. Make installs a package from a registry, and this one is not ready to publish: its name, version and \`private\` flag are not set by the export yet. In Make: **Settings** → **Create a kit**, and replace the file's \`guidelines\` folder with \`guidelines/\` here. \`Guidelines.md\` stays at the top.\n`
    : "No package is included. \`guidelines/\` and \`tokens.css\` are what Make can take from the design-system docs alone. A Make kit's npm package is added when the component manifest validates.\n";
  files["README.md"] = `# ${model.name} → Figma Make\n\n${model.marker}\n\n${publish}\nDo not also add the Figma library's styles. Make flattens variables to raw values, and they would compete with tokens.css.\n`;
  return { files, archives };
}

export const TARGETS = {
  lovable: { title: "Lovable", build: lovable },
  replit: { title: "Replit", build: replit },
  bolt: { title: "Bolt.new", build: bolt },
  v0: { title: "v0", build: v0 },
  "figma-make": { title: "Figma Make", build: figmaMake },
};

// A .tgz is always an npm package here, and npm reads a package from a top folder named
// `package` (as `npm pack` writes it). Without that folder `npm install <the .tgz>` fails.
export function renderArchives(archives) {
  const out = {};
  for (const archive of archives) {
    const packed = archive.format === "tgz" ? tarGz(withGuidelines("package/", archive.files)) : zipStore(archive.files, EXPORTED_AT);
    out[archive.name] = packed;
  }
  return out;
}

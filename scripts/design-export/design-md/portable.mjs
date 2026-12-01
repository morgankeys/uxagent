// What stays out of the DESIGN.md export. The file has to make sense to a tool that has never
// seen this project, so everything about the project itself is dropped from the guidelines:
// components, file paths, commands, lint rules, validation, the git workflow, and the
// deviations backlog.
import { repoPathPattern } from "./read-docs.mjs";

// Sections (the `###` headings left by cleanGuideline) that are about the project.
const PROJECT_SECTIONS = [
  /^components?\b/, /^component (registry|inventory)/, /^inventory$/,
  /^(validation|validator)\b/, /^lint(ing)?\b/, /^commands?$/,
  /^(git )?workflow$/, /^deviations?\b/, /^in this codebase$/, /^implementation\b/,
  /^(sources|open questions)$/,
];

// Lines that name something only this project has.
const PROJECT_LINES = [
  /\buxagent\b/i,
  /\.uxagent\b/,
  /`(npm|npx|pnpm|yarn|git|gh)\s[^`]*`/,
  /\b(stylelint|eslint|linter|lint rules?)\b/i,
  /\bdesign-validator\b|\bvalidator\b/i,
  /\bdeviations?[- ]backlog\b/i,
  /(^|[\s`(])ds\/[a-z][\w-]*/,
  /\bgit (workflow|branch)\b|\bpull requests?\b/i,
];

const DO_DONT_HEADING = /^do(?:'?s)?\s*(?:\/|and|&)\s*don'?ts?$/i;

const isProjectLine = (line, config) =>
  repoPathPattern(config).test(line) || PROJECT_LINES.some((pattern) => pattern.test(line));

// Drops any table the filter left with a header and no rows.
function tidyTables(lines) {
  const out = [];
  let table = [];
  const flush = () => {
    if (table.length > 2) out.push(...table);
    table = [];
  };
  for (const line of lines) {
    if (line.trim().startsWith("|")) table.push(line);
    else {
      flush();
      out.push(line);
    }
  }
  flush();
  return out;
}

// Splits the text cleanGuideline returns into its `###` subsections.
function subsections(text) {
  const parts = [];
  let current = null;
  for (const line of text.split("\n")) {
    if (/^###\s/.test(line)) {
      current = { heading: line.replace(/^###\s+/, "").trim(), lines: [] };
      parts.push(current);
    } else if (current) current.lines.push(line);
  }
  return parts;
}

// Returns { body, dos }. `body` is the guideline's text without the project's own sections and
// lines. `dos` is its Do / Don't bullets, which the export merges into one closing section.
export function portableGuideline(text, config) {
  const kept = [];
  const dos = [];
  for (const { heading, lines } of subsections(text)) {
    if (PROJECT_SECTIONS.some((pattern) => pattern.test(heading.toLowerCase()))) continue;
    const body = tidyTables(lines.filter((line) => !isProjectLine(line, config))).join("\n").trim();
    if (DO_DONT_HEADING.test(heading)) {
      for (const line of body.split("\n")) {
        const m = /^\s*[-*]\s+(?:\*\*)?(Do|Don't|Don’t)(?:\*\*)?:?\s+(.*\S)\s*$/i.exec(line);
        if (m) dos.push(`${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}`);
      }
      continue;
    }
    if (body) kept.push(`### ${heading}\n\n${body}`);
  }
  return { body: kept.join("\n\n"), dos };
}

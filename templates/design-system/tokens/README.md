# Tokens

Drop zone for token exports. The default is a Figma variables export (`.zip`), one zip per
collection. Tokens from this repo, another repository, or another design tool can land
here too when they use the same export shape. Treat the files as a mirror of the source:
re-export when it changes rather than editing here.

`npx uxagent design-tokens` unpacks each zip into its own folder under `unpacked/`, which
is tracked in git so token changes are reviewable in pull requests, then writes the token
CSS and the token manifest. Its settings, the token prefix (`namespace`) among them, are
under `tokens` in `.uxagent/config.json`.

Procedure: the `design-tokens` skill.

# HDEP development

- Write code comments and repository documentation in English.
- Keep the stable plugin ID `hdep` and the name `Hermes Desktop Enhancement Plugin`.
- Use the public Hermes Desktop SDK, not private app imports or React internals.
- Keep source in `src/`; never hand-edit generated files under `dist/`.
- Add enhancements only after their behavior has been specified.
- Make enhancements independently disposable and test cleanup on disable and reload.
- Use theme tokens and native SDK components for UI controls.
- Run `npm run verify` before reporting completion.
- Distinguish fixture verification from real Electron rendering and activation.
- Do not install into a live Desktop, commit, or push unless requested.
- Put each full Markdown sentence on its own physical line.

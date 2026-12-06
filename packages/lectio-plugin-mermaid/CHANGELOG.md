# @eventuras/lectio-plugin-mermaid

## 0.1.0

### Minor Changes

- a7f449e: First release: Mermaid diagrams for Lectio Docs.
  
  Add `plugins: [mermaid()]` to the docs config, and every code block fenced as
  `mermaid` is drawn as a diagram. Mermaid loads in the browser on the first page
  with a diagram, and never on the others. Until a diagram is drawn — without
  JavaScript, or when it has a syntax error — the block shows as code. Diagrams
  follow the page between light and dark (`data-theme` on `<html>`, a `dark`
  class, or the system setting), with `lightTheme`, `darkTheme` and Mermaid
  `config` as options.

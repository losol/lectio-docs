---
title: Writing docs
description: How pages and navigation are derived.
---

# Writing docs

Each markdown file under `content/` maps 1:1 to a URL. Folders become
navigation sections. Frontmatter `title` and `description` drive the page
header and the search index.

![A file under content/ becomes a page at the matching URL](images/files-to-urls.svg)

Images and other media go next to the markdown and are embedded by a relative
path, as above. They travel with the page when it is built.

```md
---
title: My page
---

# My page

Content goes here.
```

## Diagrams

With the Mermaid plugin in `docs.config.mjs`, a `mermaid` block is drawn as a
diagram. Without JavaScript, or before it loads, it shows as code.

```mermaid
flowchart LR
  md["content/**/*.md"] --> build["lectio build"] --> site["dist/"]
```

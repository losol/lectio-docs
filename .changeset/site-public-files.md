---
"lectio-docs": minor
---

Published files, sound and video, and installer-friendly plugin blocks.

- The site serves `<output>/public` at its root: the config's new `assets`,
  the images and media pages embed, and the search index, which moves there
  too.
- Image syntax pointing at sound or video (`![Waves](sounds/waves.wav)`)
  renders an audio or video player.
- A plugin block with a placeholder shows that text instead of its code until
  it has been drawn.
- While a plugin block holds the page (`context.hold`), the site asks before
  navigating away, naming what is going on, and the browser before the tab
  closes.
- Fix: plugin blocks were remounted whenever the router re-rendered the page,
  which redrew diagrams and would have cut an install short. `@eventuras/markdown`
  0.16.2 keeps rendered elements mounted across renders.

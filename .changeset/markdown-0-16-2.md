---
"lectio-docs": patch
---

Upgrade `@eventuras/markdown` to 0.16.2, which keeps rendered elements mounted
when the page renders again. Plugin blocks stay put through the router's
re-renders without the page memoizing its markdown body, the workaround 0.4.0
shipped with.

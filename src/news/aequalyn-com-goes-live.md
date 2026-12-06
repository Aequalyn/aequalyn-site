The website is now served from **aequalyn.com**, and was hardened on the way.

## What keeps it safe

- **A strict script policy.** Every page runs under a Content-Security-Policy with no inline
  code: scripts come only from the site's own files.
- **HTTPS everywhere,** with HSTS, cross-origin protections, hidden and source files refused,
  and `www` redirected to the bare domain.
- **Signed deploys.** A new version of the site is uploaded over HTTPS in batches signed with
  a key only the build and the host know; anything unsigned is refused.
- **Careful counters.** Views, copies and hearts are limited per address and per cookie, and
  the contact form is capped per day.
- **Safe documentation.** The docs are built from the repositories' Markdown, and raw HTML in
  it is rebuilt from an allow-list with only safe link schemes.

The site's source, and how to host it yourself, is in
[aequalyn-site](https://github.com/Aequalyn/aequalyn-site).

Anyone can now publish to Aequalyn's **Market**: plugins, themes, cursors, wallpaper packs,
looks and apps, each in a repository of their own.

## How publishing works

1. Read the guidelines for your kind.
2. Run the same checks the bot runs: `aequalyn-store check <kind> . --market`.
3. Open an issue with the Publish form. The bot pins your commit, checks it and posts its
   report on the issue.
4. A reviewer answers with a label: **approved** runs the checks once more at the pinned
   commit and adds it to the catalog; **rejected** closes the issue.

## Why it is pinned

Every Store installs an item at the exact commit that was checked and approved, never at
whatever the repository holds later. An update is a new issue, checked the same way.
Plugins that need root say so in their manifest, and the root gate asks you each time.

Start with [Publish a plugin](/docs/publish-plugin/) or [Publish a theme](/docs/publish-theme/).

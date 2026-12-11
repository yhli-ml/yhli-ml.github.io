# yhli-ml.github.io

Personal website of Yuhang Li, served at <https://yhli-ml.github.io>.

Plain static HTML/CSS/JS, with no build step. To preview locally:

```sh
python3 -m http.server 8123
```

- Reading notes live in [`reading.md`](reading.md). A new note is just `## Title or URL` plus your thoughts; [`scripts/reading.mjs`](scripts/reading.mjs) fills in the date, link, tags and TL;DR with Claude, and builds `feed.xml` and the share pages.
- How to edit everything else: see [EDITING.md](EDITING.md) (in Chinese).

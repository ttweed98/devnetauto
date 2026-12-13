# Adding a project to devnetauto.com

Every project is two things: an optional demo folder, and one Markdown file.
The `/projects` page, the project page and the home page update themselves.

## 1. The demo (skip for case studies)

Copy `templates/demo/` to `public/demos/<name>/` and build the demo in its
`index.html`. It loads the shared look from `public/demos/_kit/`:

- `kit.css`: brand colors, fonts, header, footer, panels (`.card` with an `h2`
  title bar), buttons (`.launch`, `.ghost`, `.tbtn`), the light/dark tokens.
- `kit.js`: the light/dark toggle (needs `button#themeBtn` with `span#themeLbl`).

Change a token in `kit.css` and every demo changes with it.

Rules for public demos:
- Sample data only. No real hostnames, IPs, tenants or company names.
- No API keys and no calls to an LLM or a real device from the browser.
  Agents go in as **recorded runs**: run it for real in the lab, save the run
  as JSON, and have the demo replay it (`status: replay`).

## 2. The Markdown file

Create `src/content/projects/<name>.md`. The file name is the URL:
`/projects/<name>/`.

```markdown
---
title: "Project name"
summary: "One or two sentences. Shown on the card and under the title."
pubDate: 2026-12-13
tags: ["agentic-ai", "nautobot"]
status: demo            # demo | replay | lab | case-study | building
demo: /demos/<name>/    # optional
link: /lab              # optional: a page on this site
video: https://youtu.be/<id>          # optional: embedded on the project page
repo: https://github.com/ttweed98/... # optional
post: <post-slug>       # optional: a post in src/content/posts
cover: /images/projects/<name>.jpg    # optional: 16:9 screenshot in public/
coverAlt: "What the screenshot shows"
featured: true          # shows on the home page (newest 3)
draft: false
---

Write-up: the problem, what it does, how it works, what's next.
```

## 3. Check and ship

```powershell
npm run build
npm run preview    # http://localhost:4321/projects/
git add public/demos/<name> src/content/projects/<name>.md public/images/projects
git commit -m "Project: <name>"
git push
```

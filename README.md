# informati.cc

The posts, their media and author profiles live in [blog/](blog/). The custom static site generator, browser UI, and other pages live in [platform/](platform/).

## Run locally

Use Node.js 22.12 or newer. From the repository root, run

```sh
npm --prefix platform ci
npm --prefix platform run dev
```

Open [localhost:3000](http://localhost:3000). The dev server watches the blog, templates, styles, scripts and static pages. Saving changes rebuilds the site and reloads the browser. Stop it with Ctrl+C. To use a different port, append `-- --port 4000` to the dev command.

## Write a post

Create a folder named `blog/YYYY-MM-DD-my-post/` and add an `index.md` file with YAML front matter.

```markdown
---
title: My post
authors: [hirusha]
tags: [linux, tutorial]
---

Write the opening paragraph here. The post list uses it as the preview.

![Screenshot](image.png)
```

- The folder determines the URL, such as `/blog/YYYY/MM/DD/my-post`. Undated folders use the folder name directly and need a `date: YYYY-MM-DD` field.
- Put images beside the Markdown. The build copies PNG, JPEG, GIF, WebP and AVIF files referenced in published posts. Local ZIP attachments are excluded.
- The image viewer follows the order of images in each post, including images inside collapsed sections. Click an image to open it, then use thumbnails, arrow keys or swipes to browse. Press Escape to return to the post.
- Set `draft: true` to keep a post out of the build. Empty files, `hidden-*` folders, backups and files ending in `.hidden` are also omitted. A future date alone does not hide a post.
- The renderer accepts trusted Markdown and embedded HTML. It supports the existing `index.mdx` package pickers by reading their data, without running JSX or arbitrary JavaScript imports.
- Edit [authors.yml](blog/authors.yml) for the profile and social links.

## Customize the homepage

The homepage and `/blog` share a chronological feed. Readers can switch between list, compact and card layouts. The site remembers their choice and color theme in the browser.

- To give a post a preview photo, put a landscape JPEG, PNG or WebP in [covers/](platform/public/img/covers/) named after the post slug, such as `vmware-on-arch.jpg`. The current photos are 720 × 405. Record photo credits in [photos.md](platform/photos.md). Without a cover, the preview uses the first local image in the post if available. Cover photos stay outside the article gallery.
- To change the Featured feed and sidebar recommendations, edit the ordered `featured` list in [build.js](platform/src/build.js). Only published posts appear.
- To change the introduction, edit `intro()` in [views.js](platform/src/views.js). The name comes from the author profile. The topic shortcuts and their colors live in [navigation.js](platform/src/navigation.js).
- Subscribe opens the RSS and Atom feeds. The blog does not collect email addresses.

## Customize the site

| File | Purpose |
| --- | --- |
| [content.js](platform/src/content.js) | Post discovery, metadata and dates |
| [markdown.js](platform/src/markdown.js) | Markdown, code highlighting, callouts and package pickers |
| [views.js](platform/src/views.js) | HTML for listings, archives and articles |
| [navigation.js](platform/src/navigation.js) | Header, sidebars, topics and feed subscription dialog |
| [style.css](platform/public/style.css) | Theme colors, typography, shared components and responsive layouts |
| [prose.css](platform/public/prose.css) | Article text, code blocks, tables, callouts and package pickers |
| [site.js](platform/public/js/site.js) | Search, preferences and copying code |
| [toc.js](platform/public/js/toc.js) | Section highlighting and mobile table of contents |
| [viewer.js](platform/public/js/viewer.js) | Post image gallery, zoom and swipe navigation |
| [build.js](platform/src/build.js) | Page generation, feeds, sitemap and search index |

The existing legal page and docs are under [platform/pages/](platform/pages/). Swetrix runs only on informati.cc. Comments remain disabled. [Artalk service notes](platform/artalk.md) are kept separately.

## Build and deploy

```sh
npm --prefix platform test
npm --prefix platform run preview
```

The test command builds the production site and checks the published posts, links, local images, feeds, search index and Markdown rendering. Use `npm --prefix platform run build` for the build alone. Preview serves the output at [localhost:3000](http://localhost:3000) by default.

The GitHub Pages workflow builds and tests on pushes to `main` and publishes only `platform/build/`. Local development uses a separate `platform/.dev/` directory.

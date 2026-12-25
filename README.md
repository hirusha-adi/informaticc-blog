# informati.cc

The posts, their media and author profiles live in [blog/](blog/). The custom static site generator, browser UI, and other pages live in [platform/](platform/).

## Run locally

Use Node.js 22.12 or newer. From the repository root, run

```sh
npm --prefix platform ci
npm --prefix platform run dev
```

Open [localhost:3000](http://localhost:3000). The dev server watches the blog, templates, styles, scripts and static pages. Saving changes rebuilds the site and reloads the browser. Stop it with Ctrl+C. To use a different port, append `-- --port 4000` to the dev command.

## Edit posts locally

Install the platform dependencies once with `npm --prefix platform ci` as above. The editor shares the blog's Markdown renderer, fonts and styles. From the repository root, run

```sh
npm --prefix editor ci
npm --prefix editor run dev
```

Open [localhost:3001](http://localhost:3001). The editor listens on the local machine only. Its preview works independently. Run the blog dev server in another terminal if you want to follow **View blog** or open a published post on port 3000.

- Search by title, slug or tag and narrow the results with **All**, **Published**, **Drafts** or **Featured**. The filters reflect what's saved on disk. **Featured** shows published picks only.
- **New post** creates a dated folder and a draft in `blog/`. **Details** edits the title, tags, authors, date, publication status and featured setting.
- Use the status menu beside the filename to **Move to draft (hide)** or **Publish**, then **Save**. Drafts stay in the editor and disappear from the next build, including search, feeds and recommendations. Publishing restores the same URL.
- Use **Feature** to add a post to the Featured feed or **Featured** to remove it. Save the change. Drafts remember this setting for when you publish them.
- Choose **Write**, **Split** or **Preview**. Drag the divider to resize the panes.
- Use **Save** or Ctrl+S (Cmd+S on macOS) to write the Markdown or MDX file. Edits stay in the browser until saved. The editor warns before discarding changes and refuses to overwrite a newer version on disk. It never commits or pushes your posts.
- Insert a local image with the toolbar, paste it or drop it into the source pane. **Upload and insert** writes the image immediately to that post's folder and adds its Markdown link to the editor. Save the post to keep the link.
- The preview disables scripts and interactive embeds. Check those on the blog itself.

### Image size and alignment

Click an image in the editor preview or place the cursor in its Markdown and use the image button. Set the width in percent or pixels and choose left, center or right. You can also drag the green corner handle in the preview. **Auto** restores the original size. All images default to centered and fit within the content column, even on mobile.

```markdown
![Original size, centered](image.png)
![Half the column width, centered|50%](image.png)
![Right aligned|60%|right](image.png)
![Left aligned at 320 pixels|320|left](image.png)
```

The size and alignment stay out of the alt text. The blog's image viewer opens the original file.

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

- To give a post a preview photo, put a landscape JPEG, PNG or WebP in [covers/](platform/public/img/covers/) named after the post slug, such as `vmware-on-arch.jpg`. Use 720 × 405 for photos. Record cover credits in [photos.md](platform/photos.md). Without a cover, the preview uses the first local image in the post if available. Cover photos stay outside the article gallery.
- Set `featured: true` or `featured: false` in a post's YAML, or use the editor. Explicit picks appear newest first, followed by the original picks in [featured.js](platform/src/featured.js) that have no override. The sidebar recommends five posts. It starts with featured picks and fills remaining spots with recent posts, skipping the current article and any marked `featured: false`.
- To change the introduction, edit `intro()` in [views.js](platform/src/views.js). Tag names and colors live in [navigation.js](platform/src/navigation.js).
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

The platform test command builds the production site and checks the published posts, links, local images, feeds, search index and Markdown rendering. Run `npm --prefix editor test` separately to check the editor using temporary posts. Use `npm --prefix platform run build` for the build alone. Preview serves the output at [localhost:3000](http://localhost:3000) by default.

The [GitHub Pages workflow](.github/workflows/deployment.yml) builds and tests the site on each push to `main`. It deploys only `platform/build/` to [informati.cc](https://informati.cc/). To redeploy manually, open **Actions → Deploy platform to GitHub Pages → Run workflow** and select `main`. Other branches can run the build checks manually without deploying. Local development uses a separate `platform/.dev/` directory.

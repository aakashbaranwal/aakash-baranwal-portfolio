# Aakash Baranwal — Cinematic Portfolio

## Overview

This is a dependency-light, single-page personal portfolio designed for an executive audience. The experience opens with a cinematic Earth/network sequence controlled directly by scroll position, then transitions into measurable impact, enterprise systems, career depth, recognition, technical capabilities, credentials, and creative work.

The design intentionally avoids looking like a conventional resume website. The narrative is:

**global systems → measurable outcomes → systems built → career depth → recognition → technical breadth → continuous learning → creative work**

## Why the Earth animation is frame-based

The supplied Google Flow animation is 24 frames per second. The clean portion is approximately the first 8 seconds, giving 192 frames. Those frames are rendered through one HTML canvas instead of 192 visible `<img>` elements.

The browser maps scroll progress to the frame sequence:

- 0% scroll → frame 0001
- 50% scroll → approximately frame 0096
- 100% scroll → frame 0192

The site never uses the incorrect generated Flow text after the clean animation endpoint. The Hyderabad label was intentionally removed from the Earth scene because the actual convergence point in the supplied artwork is not geographically accurate enough to label as Hyderabad. Hyderabad is shown as the current location in normal HTML content instead.

## Project structure

```text
Aakash-Baranwal-Cinematic-Portfolio/
├── index.html
├── styles.css
├── app.js
├── content.js
├── .env.example
├── README.md
├── TECHNICAL-DOCUMENTATION.md
├── QA-REPORT.json
├── assets/
│   ├── badge-copilot-operative.png
│   ├── badge-asana-foundations.png
│   └── badge-firebase-serverless.png
└── frames/
    ├── frame-0001.jpg
    ├── frame-0002.jpg
    ├── ...
    └── frame-0192.jpg
```

## Single-source content editing

All user-facing portfolio copy is centralized in:

```text
content.js
```

Edit that file to change:

- name
- title
- summary
- email
- LinkedIn
- navigation labels
- impact metrics
- systems/projects
- experience
- early work
- awards
- achievements
- skills
- certifications
- badges
- poetry book copy
- contact CTA
- footer
- accessibility labels
- metadata

The layout code does not contain the portfolio's substantive copy. This means content can be added, removed, or rewritten without redesigning the page.

The `.env.example` file is intentionally limited to deployment/environment placeholders. Public profile information is not treated as a secret, so it belongs in the structured configuration rather than an environment variable.

## Run locally

### Option 1 — Python

From the project folder:

```bash
python3 -m http.server 8000
```

Open:

```text
http://localhost:8000
```

### Option 2 — VS Code / Cursor Live Server

Open the project in Cursor and use a Live Server extension to serve `index.html`.

### Option 3 — Any static hosting server

The project contains no mandatory build step. Any static web server can host it.

## Important: do not open index.html directly

Use a local HTTP server rather than `file://`. The canvas loader uses `fetch()` to retrieve frames, and browsers restrict some local-file requests for security reasons.

## Editing your content

Open `content.js` and edit the relevant object.

Example:

```js
hero: {
  name: "AAKASH BARANWAL",
  tagline: "Enterprise SaaS Governance · Automation · AI-Driven Transformation",
  summary: "Your new summary...",
  email: "your@email.com",
  linkedin: "https://linkedin.com/in/your-profile",
  location: "Hyderabad, India"
}
```

No component or CSS change is required for ordinary copy changes.

## Adding an experience entry

Add another object to `content.experience.items` with:

- period
- role
- company
- context
- description
- highlights
- stack

The renderer creates the timeline automatically.

## Adding a skill

Add a string to an existing `capabilities.groups[].skills` array or add a new group. The design will wrap the pills automatically.

## Adding a badge

Add a badge object under `content.proof.badges` and place the image in `assets/`.

Each badge supports:

- title
- issuer
- date
- image
- verification URL
- note

## Replacing the Earth animation

Replace the 192 JPG files in `frames/` while preserving the four-digit naming scheme and frame count, or update the constants in `app.js` if the sequence changes.

The current implementation is intentionally bounded to a 36-frame decoded working cache. This prevents the browser from holding all 192 1280×720 decoded images in memory simultaneously.

## Deployment

Because the project is static, it can be deployed to services that host static HTML/CSS/JavaScript.

Typical workflow:

1. Create a Git repository.
2. Add the project files.
3. Push the repository.
4. Connect the repository to your preferred static hosting provider.
5. Configure the site root as the repository root.
6. Deploy.
7. Test the scroll experience on desktop and mobile.

## Performance notes

The frame sequence is approximately 38 MB as supplied. The page does not decode all frames at once. It loads the current frame plus a small predictive neighborhood and evicts distant decoded ImageBitmaps.

The visual canvas is capped at a device-pixel ratio of 2. This keeps Retina displays sharp without multiplying memory consumption unnecessarily.

## Accessibility

The page includes:

- semantic sections
- keyboard navigation
- a skip link
- real HTML text rather than text baked into the animation
- meaningful image alt text for credentials
- reduced-motion support
- accessible links

When `prefers-reduced-motion` is enabled, the Earth remains a static visual rather than becoming a scroll-driven animation.

## Browser testing checklist

Before publishing:

- Chrome desktop
- Safari desktop
- Edge desktop
- Chrome Android
- Safari iPhone
- keyboard navigation
- reduced-motion mode
- slow network simulation
- fast scroll downward
- fast scroll upward
- partial scroll and stop
- refresh while midway through the page

## Content accuracy policy

The portfolio uses the latest resume content plus explicit corrections and additions supplied by Aakash Baranwal in the project conversation. It does not invent employers, awards, metrics, dates, or certifications.

Where two sources conflict, the explicitly supplied correction is treated as the current instruction for the website, and the technical documentation should be updated if the underlying resume is later changed.


## Earth animation loading

The Earth sequence uses native browser `Image` loading rather than `fetch()`/`createImageBitmap()`. This is intentional: it keeps the 192-frame scroll scrub compatible with both a normal web server and a local `index.html` preview, without relying on fetch/CORS behavior. The renderer keeps a bounded working cache and falls back to the nearest already-loaded frame while the exact target frame is decoding.

For the most reliable production deployment, serve the folder from a normal static web host or local HTTP server.

## Book cover image

The poetry-book section reads its image from `assets/cover-page.png`. To replace the displayed book cover in the future, replace that file with your new image using the exact filename `cover-page.png`. No HTML, JavaScript, CSS, or configuration changes are required. The supplied cover is included as the default file.

## Revision notes — current build

- Fixed the `undefined` label in every Selected Systems card by centralizing the system outcome label in `content.js`.
- Added **AIDA** as a live selected system with its live URL from the latest resume.
- Kept the 3,000+ Microsoft-license reclamation metric separate from the Adobe/Asana/Smartsheet reclamation workflow.
- Added the DEI Student Exchange / YOLO project page link from the official DEI site. The original YOLO app was hosted locally according to the profile source, so the portfolio links to the official DEI project page rather than claiming a currently live app URL.
- Removed the 2022 Q3 Above & Beyond recognition from the recognition and credentials lists as requested.
- Added additional source-supported recognition: Linux Foundation Developer Do-Gooders Scholarship and Nutanix Cloud Computing Scholarship.
- Added the American Airlines Ugadi pot-painting competition win to the achievements section.

## V11 content decisions

The portfolio deliberately removes copy that explains how the portfolio itself was designed. Section introductions now communicate either Aakash's work, career progression, capability breadth, or the purpose of the credential/recognition section. The DEI project-page CTA was removed as requested.

V11 also fixes empty CSS grid tracks so the space after an uneven final row inherits the section's surface color instead of appearing as a contrasting grey strip.

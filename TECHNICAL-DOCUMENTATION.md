# Technical Documentation — Aakash Baranwal Cinematic Portfolio

## 1. Product intent

This project is not a résumé rendered as a webpage. It is an executive-facing personal brand experience designed to communicate three things quickly:

1. Aakash can operate deeply inside enterprise technology.
2. Aakash can turn operational complexity into measurable business outcomes.
3. Aakash also builds, experiments, learns, mentors, and creates outside a formal job description.

The visual system deliberately combines a cinematic opening with an editorial body. The contrast prevents the site from becoming a generic neon developer portfolio.

## 2. Architecture

The project is intentionally dependency-light:

```text
index.html
   ↓
content.js
   ↓
app.js
   ↓
styles.css
   ↓
assets + frames
```

### index.html

Defines semantic page structure and empty render targets. It contains no substantive portfolio copy.

### content.js

The single source of truth for visible text and structured data.

### app.js

Responsible for:

- metadata
- HTML rendering
- content escaping
- navigation
- canvas setup
- frame loading
- decoded-frame caching
- scroll-to-frame mapping
- progress rendering
- responsive canvas resizing

### styles.css

Responsible for the visual system, layout, typography, responsive behavior, hover states, reduced-motion behavior, and cinematic hero treatment.

### assets/

Contains the three supplied credential badge images:

- Copilot Studio Agent Academy — Operative
- Asana Foundations Skill Badge
- Develop Serverless Apps with Firebase

### frames/

Contains the 192 JPG frames extracted from the Google Flow Earth animation.

## 3. Why Hyderabad is not overlaid on the Earth

The final supplied Earth frame was inspected. The bright network convergence point is visibly offset from the actual Hyderabad location. Adding `Hyderabad` next to that point would therefore imply geographic accuracy that the artwork does not provide.

The safer and more professional decision is to remove the geographic overlay entirely from the cinematic Earth and use Hyderabad, India as normal HTML content elsewhere on the page.

If a future Flow sequence converges on an accurately placed Hyderabad coordinate, the label can be reintroduced as an HTML overlay without changing the frame renderer.

## 4. Frame renderer

### Source properties

- source frame rate: 24 fps
- source duration used: approximately 8 seconds
- frame count: 192
- source dimensions: 1280×720
- source format: JPG

### Frame mapping

The hero is 520 viewport heights on desktop. The hero uses a sticky 100vh stage.

The relationship is:

```text
normalizedScroll = travelledHeroDistance / totalHeroDistance
frameIndex = round(normalizedScroll × 191)
```

This gives a deterministic one-to-one relationship between scroll position and animation state.

### Why canvas

Using 192 visible `<img>` elements would create unnecessary DOM and layout overhead. Canvas gives one rendering surface and one visible frame at a time.

### Why ImageBitmap

`createImageBitmap()` allows the browser to decode images into a graphics-friendly representation. The implementation keeps a bounded decoded cache rather than retaining every decoded 1280×720 frame indefinitely.

### Predictive preloading

For the current frame, the loader requests:

- current frame
- six frames ahead
- three frames behind

This anticipates the most common direction of user movement while preserving reverse-scroll responsiveness.

### Cache eviction

The decoded cache is capped at 36 frames. When it exceeds the limit, the frames farthest from the current frame are closed and removed.

This is a deliberate memory-safety measure because 192 decoded 1280×720 images can consume hundreds of megabytes even when the compressed JPG files are much smaller.

## 5. Scroll performance

Raw scroll events are not allowed to redraw the canvas directly.

Instead:

```text
scroll event
    ↓
requestAnimationFrame
    ↓
calculate progress
    ↓
calculate frame index
    ↓
load current/neighborhood
    ↓
draw current bitmap when ready
```

This prevents a burst of wheel or trackpad events from causing an uncontrolled number of canvas operations.

## 6. Content architecture

The content object is divided into semantic domains:

```text
site
accessibility
hero
navigation
impact
systems
experience
earlyWork
recognition
achievements
capabilities
proof
creative
contact
footer
```

This is intentionally different from a flat `.env` file because experience, projects, skills, awards, and credentials are arrays of structured records. Structured configuration makes future additions and removals safer.

## 7. Adding content without disturbing design

The renderer uses `.map()` against arrays rather than hardcoding individual cards.

Therefore:

- add one project → one new object
- remove one project → remove one object
- add one award → one new object
- remove one award → remove one object
- add one skill → one string
- add one experience role → one object

The layout automatically reflows.

## 8. Security and HTML safety

The renderer includes an `escapeHtml()` function for configured strings before they are inserted into HTML.

This protects against accidentally interpreting characters such as `<`, `>`, `&`, single quotes, and double quotes as markup.

The site does not expose secret credentials and does not require an API key.

## 9. Why public profile information is not stored in `.env`

`.env` is normally useful for environment-specific configuration and secrets. Public portfolio information such as a name, summary, email, and LinkedIn URL is not secret.

Putting long arrays of awards and experience bullets into environment variables would also make editing less maintainable.

The project therefore uses:

```text
content.js = public content configuration
.env.example = environment/deployment placeholders
```

This still satisfies the requirement that all website text be editable from one place.

## 10. Credential proof

The credential cards use the supplied badge images and supplied verification URLs.

### Copilot Studio Agent Academy — Operative

Verification URL:

https://globalai.community/badges/a01cf877-5859-4c44-b146-e216f1ea1c87

### Asana Foundations Skill Badge

Verification URL:

https://certifications.asana.com/9a8cdac2-d4b0-4062-870d-ca14ed5818f5

### Develop Serverless Apps with Firebase

Verification URL:

https://www.credly.com/badges/3b7e7d79-b3f2-4c91-9767-0b6f38eb9e1b/public_url

## 11. Creative work placement

The poetry collection appears after the technical proof section instead of inside the hero.

The exact requested presentation is:

**BEYOND TECHNOLOGY**

# Even my SILENCE was for YOU

*A poetry collection by Aakash Baranwal*

**Some promises are spoken.**
**Some are written.**

**Coming Soon**

The visual treatment uses a literary serif against the otherwise modern enterprise interface. The purpose is to create a memorable human contrast without distracting from professional credibility.

## 12. Experience presentation strategy

The experience section intentionally shows more than a title and four bullets.

American Airlines receives the strongest space because it represents the current enterprise applications and SaaS governance scope.

LTIMindtree receives detailed Microsoft Premier & Partner support depth because it demonstrates advanced Exchange Online, hybrid identity, escalation, SLA ownership, Product Engineering collaboration, mentoring, and knowledge management.

Capgemini receives the most detailed historical technical depth because the supplied experience demonstrates Microsoft 365 administration, Hybrid Exchange, identity, security, migrations, diagnostics, licensing, high-risk mailbox operations, VIP/C-suite escalation, change management, and training.

LSBS remains compact because it establishes the operations and analytics foundation without competing with the later enterprise technology roles.

Earlier software engineering roles are presented separately so the visitor can see that the engineering story predates SaaS governance.

## 13. Impact strategy

The impact section intentionally combines career-wide outcomes rather than repeating only current American Airlines metrics.

The selected signals are:

- 15–20% annual SaaS spend reduction
- 3,000+ unused Microsoft licenses reclaimed
- 100% mailbox re-pinning accuracy
- P1/P2 critical incident leadership
- 5+ major SaaS platforms managed
- 6 years across enterprise technology

This makes the first content section useful to an executive reader before they reach the detailed experience.

## 14. Technology strategy

The capability map is intentionally expanded from the short resume skill list using the detailed experience supplied for the project.

The groups are:

1. Microsoft 365 & Workplace
2. Identity & Directory
3. Messaging & Diagnostics
4. Power Platform & Automation
5. Security & Compliance
6. Generative AI & SaaS Building
7. Software Engineering
8. Professional & Delivery

This prevents the site from presenting Aakash as only a Microsoft administrator. It shows the progression toward enterprise application engineering, AI, automation, analytics, and SaaS governance.

## 15. Accessibility

The implementation includes:

- semantic headings
- semantic navigation
- skip link
- keyboard-accessible links
- alt text for credential images
- reduced-motion behavior
- HTML text instead of text embedded in the Earth artwork

## 16. Responsive behavior

Desktop is the primary experience because the intended executive review is likely to occur on a large screen.

At smaller widths:

- navigation collapses
- the hero copy moves upward
- large grids become one column
- experience becomes a two-column metadata/content structure
- credential cards stack
- the poetry title scales down
- footer content becomes vertical

## 17. Maintenance procedure

When changing content:

1. Edit `content.js`.
2. Refresh the local site.
3. Check spelling and punctuation.
4. Check the affected section at desktop width.
5. Check the same section at mobile width.
6. Run the QA checks.

When changing visual design:

1. Edit `styles.css`.
2. Do not copy content strings into CSS.
3. Keep the content schema unchanged where possible.
4. Test the hero first because it is the most performance-sensitive section.

When replacing frames:

1. Keep the frame naming convention.
2. Verify dimensions.
3. Verify the final frame is clean.
4. Update `FRAME_COUNT` if the number changes.
5. Update `CLEAN_END_SECONDS` if the animation duration changes.
6. Re-run the asset checks.

## 18. Quality assurance

The included `QA-REPORT.json` records the automated checks performed on the project.

Recommended pre-production checks include:

- JavaScript syntax validation
- all frame filenames present
- first and final frame accessible over HTTP
- no phone number in the content configuration
- required awards present
- poetry title present
- badge files present
- browser smoke test in Chrome
- Safari test
- mobile test
- reduced-motion test

## 19. Known limitation of the current environment

The project can be syntax-checked and served through a local HTTP server in the development environment. A headless Chromium smoke test was attempted during development, but the restricted execution environment could not complete the browser process reliably. This is an environment limitation, not a claim that the site has been fully validated in every real browser.

The correct next validation is to open the supplied project locally in Cursor/Chrome and inspect the real scroll experience on the target MacBook.


## Replaceable book cover

The creative section loads `assets/cover-page.png`. Replace that file with another image using the same filename to update the book cover without modifying the renderer.

## Earth frame loader

The hero uses `Image` objects and a bounded cache instead of `fetch()` plus `ImageBitmap`. The change prevents the common failure mode where a portfolio opened directly from `file://` cannot fetch local JPEG assets. During scroll, the requested frame is loaded first, a predictive neighborhood is queued, and the nearest already-loaded frame is displayed while the exact target decodes. Once the target finishes loading, it is drawn immediately if it is still the requested frame.

## Current content revision

The Selected Systems renderer requires `systems.metricOutcomeLabel`; this prevents undefined labels and keeps the UI text centralized. Live projects can optionally provide `url`, and the renderer creates a link without requiring layout changes. Early-work entries can similarly provide `url` and `linkLabel`. AIDA is configured as a live project in `content.js`.

## Adaptive floating navigation (V8)

The top navigation now uses three coordinated behaviors:

1. **Adaptive contrast:** `sampleCanvasLuminance()` samples the current Earth canvas underneath the brand and link row. When the sampled luminance is high, `nav-light-surface` switches the brand and navigation to a dark treatment. On dark artwork the original light treatment returns.
2. **Floating compact state:** `updateNavigationScrollState()` adds `nav-scrolled` after 24px of page movement. CSS reduces padding and scales the floating controls by a small amount rather than applying a dramatic zoom.
3. **Active section indicator:** `setupActiveNavigation()` uses `IntersectionObserver` to add `is-active` to the navigation item corresponding to the section currently occupying the reading band.

The navigation uses `backdrop-filter`/`-webkit-backdrop-filter` for the glass effect, with a translucent fallback for browsers without backdrop-filter support. `prefers-reduced-motion` disables the scale/transition effects.


## V8 reliability changes

- The hero now has a native `<img>` frame layer beneath the optional canvas layer. This guarantees the Earth artwork remains visible even if canvas pixel inspection is unavailable.
- Local `file://` deployments no longer set `crossOrigin` on frame images.
- `image.decode()` is not awaited during frame loading, avoiding browser-specific decode stalls.
- Navigation contrast detection is isolated from the frame renderer with fail-safe error handling.
- The scroll sequence remains 192 frames and the native image layer swaps to the requested cached frame.

## V9 Navigation Interaction Update

V9 adds a restrained Apple/macOS-inspired magnetic hover interaction to both navigation zones.

### Brand: AAKASH BARANWAL
- The brand remains text-first rather than becoming a permanent glass pill.
- On pointer hover it scales to approximately 1.06–1.08x and follows the pointer by a very small amount.
- A translucent blurred micro-glass halo appears only during interaction.
- The halo adapts to the light/dark navigation state.

### Right navigation links
- The complete navigation remains inside the primary glassmorphism pill.
- The hovered link scales up to approximately 1.12x.
- Nearby links receive a much smaller scale increase based on cursor distance.
- The active/hovered link receives a subtle translucent inner surface and shadow.
- CSS transforms are used, so the magnification does not change document layout or cause neighboring content to jump.

### Why the glass treatment differs
A permanent glass capsule around both the left brand and the right navigation would create two equally heavy visual containers at the top of the hero. V9 therefore uses:
1. A persistent glass container for the right navigation, where it has a functional grouping purpose.
2. A temporary micro-glass halo for the left brand, revealed only on interaction.
This preserves hierarchy while giving both sides the same interaction language.

### Accessibility
The magnetic interaction is disabled when `prefers-reduced-motion: reduce` is active and is only attached for devices advertising fine pointer hover capability.


## V10 Changes

- Navigation contrast now classifies the actual page section beneath the fixed navigation, so dark sections such as Early Building Years and Beyond Technology keep white navigation text while light editorial sections use dark navigation text.
- The Earth hero continues to use canvas luminance sampling only while the navigation is over the Earth; page-section classification takes over after the hero.
- Empty cells in uneven Systems and Recognition grids now use the exact parent surface color instead of exposing a contrasting grid background. This prevents the grey block after AIDA and the unused space after the final recognition card.
- The Recognition section now focuses on recent and professionally relevant awards: Microsoft CMA Award (2025), LTIMindtree iWin Award (2025), Capgemini Reward & Recognition Above & Beyond (2023), Capgemini XtraMile FireFighter (2022), and Ace Pro Learning Champion (2022). Older 2020 scholarship/recognition entries were intentionally removed from this section.
- Azure App Service and Azure AI Foundry were added to the capability map and the American Airlines technology stack to reflect the user's stated hands-on experience.
- The former certification/recognition explanatory sentence was replaced with concise editorial copy; it is ordinary section introduction text, not a quotation.

## V11 content and surface cleanup

- Removed meta-commentary about designing a portfolio for an executive audience.
- Replaced section introductions with concise, visitor-facing statements that describe Aakash's work or the purpose of the section.
- Removed the DEI project-page CTA while retaining the early-career experience entry.
- Kept the professional philosophy line in the Impact section because it communicates a clear point of view about engineering outcomes.
- Reworked the Field Note into a concise operating principle.
- Fixed uneven CSS grid tracks so empty cells use the same surface color as their parent grid instead of exposing the separator color as a grey block.
- Kept Azure App Service and Azure AI Foundry in the capability map and relevant American Airlines technology stack.

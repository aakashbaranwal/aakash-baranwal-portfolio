// Read the single source of truth so the renderer never duplicates portfolio copy.
const content = window.siteContent;
// Cache the hero section that controls the scroll timeline.
const heroSection = document.querySelector("[data-hero-section]");
// Cache the canvas used to draw the current Earth frame.
const canvas = document.getElementById("hero-canvas");
// Create the always-visible native image layer used as the robust frame renderer.
const frameImage = document.getElementById("hero-frame-image");
// Create a two-dimensional drawing context for optional high-resolution canvas rendering.
const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
// Cache the progress indicator that mirrors scroll progress.
const progressBar = document.querySelector("[data-progress-bar]");
// Cache the floating navigation so its contrast and compact state can follow the page.
const siteNav = document.getElementById("site-nav");
// Cache the navigation links after they are rendered for active-section highlighting.
let navLinks = [];
// Store the exact number of extracted source frames.
const FRAME_COUNT = 192;
// Store the source extraction frame rate for documentation and timing calculations.
const SOURCE_FPS = 24;
// Store the clean animation endpoint so the corrupted Flow frames are never used.
const CLEAN_END_SECONDS = 8.012;
// Limit the number of decoded bitmaps kept in memory at once.
const MAX_DECODED_FRAMES = 36;
// Track the frame currently drawn to avoid redundant canvas work.
let currentFrame = -1;
// Track the frame requested by the latest scroll position.
let requestedFrame = 0;
// Track the animation-frame callback used to coalesce scroll events.
let animationFrameId = 0;
// Track the current canvas pixel ratio so the renderer remains sharp without excessive memory use.
let canvasRatio = 1;
// Respect the visitor's reduced-motion preference.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Store loaded HTMLImageElement objects in a bounded cache so the animation works from both HTTP and file:// URLs.
const imageCache = new Map();
// Store frames currently loading so duplicate requests share the same promise.
const loadingFrames = new Map();

// Escape configured strings before inserting them into HTML attributes or markup.
function escapeHtml(value) {
  // Convert the supplied value to a string before replacement.
  return String(value).replace(/[&<>'"]/g, (character) => ({
    // Escape ampersands first so generated entities remain safe.
    "&": "&amp;",
    // Escape less-than signs so text cannot become markup.
    "<": "&lt;",
    // Escape greater-than signs so text cannot close elements unexpectedly.
    ">": "&gt;",
    // Escape single quotes for safe attribute usage.
    "'": "&#39;",
    // Escape double quotes for safe attribute usage.
    '"': "&quot;",
  })[character]);
}

// Set browser metadata from the central configuration.
function renderMetadata() {
  // Set the browser title from configuration.
  document.title = content.site.title;
  // Set the meta description from configuration.
  document.querySelector('meta[name="description"]').setAttribute("content", content.site.description);
  // Set the hero accessibility label from configuration.
  heroSection.setAttribute("aria-label", content.accessibility.heroLabel);
  // Set the navigation accessibility label from configuration.
  document.querySelector("[data-primary-nav]").setAttribute("aria-label", content.accessibility.primaryNavigation);
  // Set the skip-link label from configuration.
  document.querySelector("[data-skip-link]").textContent = content.accessibility.skipToContent;
}

// Render the global navigation from configuration.
function renderNavigation() {
  // Cache the navigation container.
  const navigation = document.querySelector("[data-nav-links]");
  // Render every configured navigation item as a real anchor.
  navigation.innerHTML = content.navigation.map((item) => `
    <a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>
  `).join("");
  // Render the configured name as the brand.
  document.querySelector("[data-brand]").textContent = content.hero.name;
  // Cache the generated links so active-section and keyboard-friendly states can be updated efficiently.
  navLinks = [...navigation.querySelectorAll("a")];
  // Give each link a stable target id for the active-section observer.
  navLinks.forEach((link) => link.dataset.target = link.getAttribute("href").replace(/^#/, ""));
}

// Estimate the luminance behind a navigation area using the currently rendered Earth canvas.
function sampleCanvasLuminance(x, y, width, height) {
  // Convert CSS coordinates into canvas backing-store coordinates for pixel sampling.
  const sx = Math.max(0, Math.floor(x * canvasRatio));
  // Clamp the vertical sample origin to the canvas bounds.
  const sy = Math.max(0, Math.floor(y * canvasRatio));
  // Clamp the sample width to the available backing-store width.
  const sw = Math.max(1, Math.min(canvas.width - sx, Math.floor(width * canvasRatio)));
  // Clamp the sample height to the available backing-store height.
  const sh = Math.max(1, Math.min(canvas.height - sy, Math.floor(height * canvasRatio)));
  // Read pixels directly from the canvas; getImageData uses backing-store coordinates and ignores the drawing transform.
  let data;
  try {
    // Read a representative rectangle behind the navigation control.
    data = context.getImageData(sx, sy, sw, sh).data;
  } catch (error) {
    // Fall back to a dark classification if the browser temporarily rejects a pixel read.
    return 0;
  }
  // Accumulate perceptual luminance rather than using a simple RGB average.
  let total = 0;
  // Count the sampled pixels used for the luminance estimate.
  let count = 0;
  // Sample at most roughly 600 pixels so contrast checks stay inexpensive during scrolling.
  const pixelStep = Math.max(1, Math.ceil(Math.sqrt((sw * sh) / 600)));
  // Walk the sampled rectangle at the selected stride.
  for (let row = 0; row < sh; row += pixelStep) {
    // Walk each sampled column in the current row.
    for (let column = 0; column < sw; column += pixelStep) {
      // Convert the sampled pixel position into the flat RGBA array offset.
      const offset = (row * sw + column) * 4;
      // Add relative RGB luminance to the running total.
      total += (0.2126 * data[offset]) + (0.7152 * data[offset + 1]) + (0.0722 * data[offset + 2]);
      // Increment the number of luminance samples.
      count += 1;
    }
  }
  // Return the mean luminance on the 0–255 scale.
  return count ? total / count : 0;
}

// Adapt navigation contrast to the actual surface immediately underneath the fixed navigation.
function updateNavigationContrast() {
  // Never allow contrast detection to interrupt the Earth renderer.
  try {
    // Read the current navigation position once for section classification.
    const navRect = siteNav.getBoundingClientRect();
    // Keep the canvas luminance check for the cinematic Earth hero.
    if (heroSection.getBoundingClientRect().bottom > navRect.bottom + 8) {
      // Read the brand rectangle in viewport coordinates.
      const brand = document.querySelector('[data-brand]').getBoundingClientRect();
      // Read the navigation-link rectangle in viewport coordinates.
      const links = document.querySelector('[data-nav-links]').getBoundingClientRect();
      // Sample the Earth directly underneath the two navigation controls.
      const brandLum = sampleCanvasLuminance(brand.left, brand.top, brand.width, brand.height);
      const linksLum = sampleCanvasLuminance(links.left, links.top, links.width, links.height);
      // Use the brighter of the two samples so either control remains readable.
      const backgroundLum = Math.max(brandLum, linksLum);
      // The Earth is visually dark by design, so only bright artwork switches to light-glass/dark-text mode.
      siteNav.classList.toggle('nav-light-surface', backgroundLum >= 80);
      siteNav.classList.remove('nav-dark-surface');
      return;
    }

    // Find the section currently occupying the navigation's vertical reading position.
    const probeY = Math.min(window.innerHeight - 2, Math.max(navRect.bottom + 8, 72));
    const sections = [...document.querySelectorAll('main > section[id], .site-footer')];
    const currentSection = sections.find((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top <= probeY && rect.bottom > probeY;
    });
    // Default to the light editorial surface when no section can be classified.
    if (!currentSection) {
      siteNav.classList.add('nav-light-surface');
      siteNav.classList.remove('nav-dark-surface');
      return;
    }
    // Read the computed background color of the current section.
    const background = getComputedStyle(currentSection).backgroundColor;
    // Extract RGB channels from the browser's computed color string.
    const match = background.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    // Calculate perceptual luminance for solid section surfaces.
    const luminance = match ? (0.2126 * Number(match[1])) + (0.7152 * Number(match[2])) + (0.0722 * Number(match[3])) : 255;
    // Dark sections such as Early Building Years and Creative Work use white navigation text.
    const darkSurface = luminance < 120;
    siteNav.classList.toggle('nav-dark-surface', darkSurface);
    siteNav.classList.toggle('nav-light-surface', !darkSurface);
  } catch (error) {
    // Keep the page operational if a browser blocks pixel inspection or computed-style access.
    siteNav.classList.remove('nav-light-surface', 'nav-dark-surface');
  }
}

// Make the navigation settle into a compact floating control after scrolling begins.
function updateNavigationScrollState() {
  // Toggle the compact state after the visitor moves beyond the first 24 pixels.
  siteNav.classList.toggle('nav-scrolled', window.scrollY > 24);
  // Re-evaluate text and glass contrast because the fixed navigation may now sit over a different page section.
  updateNavigationContrast();
}

// Highlight the section currently occupying the main reading viewport.

// Add a lightweight Apple/macOS-style magnetic interaction to both the brand and navigation links.
function setupMagneticNavigation() {
  // Respect reduced-motion preferences and avoid pointer effects on touch-only devices.
  if (reducedMotion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  // Cache the brand so it receives the same refined interaction as the menu links.
  const brand = document.querySelector("[data-magnetic='brand']");
  // Cache the navigation group so the hovered link can influence its nearby neighbors.
  const navigation = document.querySelector("[data-magnetic-group]");
  // Stop when the expected navigation elements are unavailable.
  if (!brand || !navigation) return;
  // Mark the brand as interactive so CSS can expose its subtle glass halo.
  brand.classList.add("magnetic-enabled");
  // Mark the navigation group as interactive so CSS can expose the active glass surface.
  navigation.classList.add("magnetic-enabled");
  // Keep pointer coordinates local to the navigation group instead of attaching a global mouse listener.
  navigation.addEventListener("pointermove", (event) => {
    // Read all navigation links once per pointer movement.
    const links = [...navigation.querySelectorAll("a")];
    // Calculate the cursor position relative to the navigation group.
    const groupRect = navigation.getBoundingClientRect();
    const pointerX = event.clientX - groupRect.left;
    // Move each link according to its distance from the cursor, with the closest item receiving the largest scale.
    links.forEach((link) => {
      // Measure the link center in the group's coordinate system.
      const rect = link.getBoundingClientRect();
      const centerX = rect.left - groupRect.left + rect.width / 2;
      // Normalize horizontal distance so the effect fades naturally across nearby items.
      const distance = Math.abs(pointerX - centerX);
      const influence = Math.max(0, 1 - distance / 150);
      // Apply a restrained 1.00–1.12 scale without changing document layout.
      const scale = 1 + influence * 0.12;
      // Apply a tiny vertical lift to reinforce the tactile interaction without becoming gimmicky.
      const lift = influence * -1.5;
      // Store the computed transform in CSS variables so hover styling and the glass treatment remain independent.
      link.style.setProperty("--mag-scale", scale.toFixed(3));
      link.style.setProperty("--mag-y", `${lift.toFixed(2)}px`);
      // Tell CSS which item is receiving the strongest cursor focus.
      link.classList.toggle("is-magnetic-focus", influence > 0.72);
    });
  }, { passive: true });
  // Reset all link transforms when the pointer leaves the navigation group.
  navigation.addEventListener("pointerleave", () => {
    navigation.querySelectorAll("a").forEach((link) => {
      link.style.removeProperty("--mag-scale");
      link.style.removeProperty("--mag-y");
      link.classList.remove("is-magnetic-focus");
    });
  }, { passive: true });
  // Give the brand a restrained magnetic enlargement without surrounding the whole word with a permanent pill.
  brand.addEventListener("pointermove", (event) => {
    // Measure the brand's bounds so the cursor can pull the word subtly toward itself.
    const rect = brand.getBoundingClientRect();
    // Calculate the normalized cursor distance from the center of the brand.
    const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    // Keep the scale deliberately smaller than the nav-link magnification for a premium editorial feel.
    const scale = 1.08 - Math.min(0.02, Math.hypot(dx, dy) * 0.01);
    // Add a barely perceptible directional translation to make the word feel responsive rather than simply enlarged.
    const tx = Math.max(-2, Math.min(2, dx * 1.5));
    const ty = Math.max(-1.5, Math.min(1.5, dy * 0.8));
    // Store the values in CSS variables so the stylesheet controls the final transform.
    brand.style.setProperty("--brand-scale", scale.toFixed(3));
    brand.style.setProperty("--brand-x", `${tx.toFixed(2)}px`);
    brand.style.setProperty("--brand-y", `${ty.toFixed(2)}px`);
  }, { passive: true });
  // Return the brand to its neutral state when the pointer leaves it.
  brand.addEventListener("pointerleave", () => {
    brand.style.removeProperty("--brand-scale");
    brand.style.removeProperty("--brand-x");
    brand.style.removeProperty("--brand-y");
  }, { passive: true });
}

function setupActiveNavigation() {
  // Select only sections that have a matching navigation destination.
  const sections = [...document.querySelectorAll('main > section[id]')].filter((section) => navLinks.some((link) => link.dataset.target === section.id));
  // Observe the center reading band so the active item changes at a natural point.
  const observer = new IntersectionObserver((entries) => {
    // Keep sections currently visible in the reading band and rank them by visibility.
    const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
    // Leave the current active state unchanged when nothing is currently visible in the band.
    if (!visible.length) return;
    // Read the id of the strongest visible section.
    const activeId = visible[0].target.id;
    // Apply the active state to exactly one matching navigation link.
    navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.target === activeId));
  }, { rootMargin: '-38% 0px -48% 0px', threshold: [0, 0.15, 0.4, 0.7] });
  // Begin observing every relevant section.
  sections.forEach((section) => observer.observe(section));
}

// Render the cinematic hero copy independently from the Earth artwork.
function renderHero() {
  // Render the hero's eyebrow, name, title, summary, and contact links from configuration.
  document.querySelector("[data-hero-copy]").innerHTML = `
    <p class="hero-eyebrow">${escapeHtml(content.hero.eyebrow)}</p>
    <h1>${escapeHtml(content.hero.name)}</h1>
    <p class="hero-tagline">${escapeHtml(content.hero.tagline)}</p>
    <p class="hero-summary">${escapeHtml(content.hero.summary)}</p>
    <div class="hero-contact">
      <a href="mailto:${escapeHtml(content.hero.email)}">${escapeHtml(content.hero.email)}</a>
      <a href="${escapeHtml(content.hero.linkedin)}" target="_blank" rel="noopener noreferrer">${escapeHtml(content.hero.linkedin.replace(/^https?:\/\//, ""))}</a>
    </div>
  `;
  // Keep the location in the hero DOM but hidden because the supplied convergence point is not geographically accurate for Hyderabad.
  document.querySelector("[data-hero-location]").textContent = content.hero.location;
  // Render the configured scroll instruction.
  document.querySelector("[data-scroll-cue]").innerHTML = `
    <span>${escapeHtml(content.hero.scrollHint)}</span>
    <span aria-hidden="true">↓</span>
  `;
}

// Render the measurable impact section.
function renderImpact() {
  // Read the impact configuration once.
  const section = content.impact;
  // Build the editorial heading and metric cards from configuration.
  document.querySelector('[data-section="impact"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="metric-grid">
        ${section.metrics.map((metric) => `
          <article class="metric-card">
            <strong>${escapeHtml(metric.value)}</strong>
            <h3>${escapeHtml(metric.label)}</h3>
            <p>${escapeHtml(metric.detail)}</p>
          </article>
        `).join("")}
      </div>
      <div class="signal-line"><span>${escapeHtml(section.signalLabel)}</span><p>${escapeHtml(section.signal)}</p></div>
    </div>
  `;
}

// Render the selected systems section.
function renderSystems() {
  // Read the systems configuration.
  const section = content.systems;
  // Render the section header and system cards.
  document.querySelector('[data-section="systems"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="system-grid">
        ${section.items.map((item) => `
          <article class="system-card">
            <div class="system-topline"><span>${escapeHtml(item.number)}</span><span>${escapeHtml(item.category)}</span></div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.description)}</p>
            <div class="system-outcome"><span>${escapeHtml(section.metricOutcomeLabel)}</span><p>${escapeHtml(item.outcome)}</p></div>
            <div class="tag-row">${item.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
            ${item.url ? `<a class="system-link" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer noopener">${escapeHtml(section.liveProjectLabel)}</a>` : ""}
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

// Render the primary professional experience timeline.
function renderExperience() {
  // Read the experience configuration.
  const section = content.experience;
  // Render the experience heading and timeline.
  document.querySelector('[data-section="experience"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="experience-list">
        ${section.items.map((item, index) => `
          <article class="experience-item">
            <div class="experience-index">${String(index + 1).padStart(2, "0")}</div>
            <div class="experience-meta">
              <span>${escapeHtml(item.period)}</span>
              <span>${escapeHtml(item.company)}</span>
            </div>
            <div class="experience-main">
              <p class="experience-context">${escapeHtml(item.context)}</p>
              <h3>${escapeHtml(item.role)}</h3>
              <p class="experience-description">${escapeHtml(item.description)}</p>
              <ul>${item.highlights.map((highlight) => `<li>${escapeHtml(highlight)}</li>`).join("")}</ul>
              <div class="tag-row">${item.stack.map((skill) => `<span class="tag">${escapeHtml(skill)}</span>`).join("")}</div>
            </div>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

// Render the early engineering roles as a compact chronological strip.
function renderEarlyWork() {
  // Read the early-work configuration.
  const section = content.earlyWork;
  // Render the early-career section.
  document.querySelector('[data-section="earlyWork"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="early-grid">
        ${section.items.map((item) => `
          <article class="early-card">
            <span class="early-period">${escapeHtml(item.period)}</span>
            <h3>${escapeHtml(item.role)}</h3>
            <h4>${escapeHtml(item.company)}</h4>
            <p>${escapeHtml(item.description)}</p>
            <div class="tag-row">${item.stack.map((skill) => `<span class="tag">${escapeHtml(skill)}</span>`).join("")}</div>
            ${item.url ? `<a class="early-link" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer noopener">${escapeHtml(item.linkLabel)}</a>` : ""}
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

// Render the awards grid.
function renderRecognition() {
  // Read the recognition configuration.
  const section = content.recognition;
  // Render every award as a visual recognition artifact.
  document.querySelector('[data-section="recognition"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="award-grid">
        ${section.awards.map((award) => `
          <article class="award-card">
            <span class="award-year">${escapeHtml(award.year)}</span>
            <div><h3>${escapeHtml(award.award)}</h3><p>${escapeHtml(award.issuer)}</p></div>
            <span class="award-detail">${escapeHtml(award.detail)}</span>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

// Render achievements and community contribution.
function renderAchievements() {
  // Read the achievements configuration.
  const section = content.achievements;
  // Render the list in an editorial two-column layout.
  document.querySelector('[data-section="achievements"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="achievement-grid">
        ${section.items.map((item, index) => `<div class="achievement-item"><span>${String(index + 1).padStart(2, "0")}</span><p>${escapeHtml(item)}</p></div>`).join("")}
      </div>
    </div>
  `;
}

// Render the expanded technical capability map.
function renderCapabilities() {
  // Read the capability configuration.
  const section = content.capabilities;
  // Render every capability group from the single configuration object.
  document.querySelector('[data-section="capabilities"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="capability-grid">
        ${section.groups.map((group) => `
          <article class="capability-card">
            <h3>${escapeHtml(group.name)}</h3>
            <div class="tag-row">${group.skills.map((skill) => `<span class="tag">${escapeHtml(skill)}</span>`).join("")}</div>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

// Render badges and conventional certifications.
function renderProof() {
  // Read the credential configuration.
  const section = content.proof;
  // Render visual badges as clickable proof cards and list formal certifications separately.
  document.querySelector('[data-section="proof"]').innerHTML = `
    <div class="section-shell">
      <div class="section-kicker"><span>${escapeHtml(section.label)}</span><span class="section-rule"></span></div>
      <div class="section-intro split-intro">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${escapeHtml(section.intro)}</p>
      </div>
      <div class="badge-grid">
        ${section.badges.map((badge) => `
          <a class="badge-card" href="${escapeHtml(badge.url)}" target="_blank" rel="noopener noreferrer">
            <div class="badge-image-wrap"><img src="${escapeHtml(badge.image)}" alt="${escapeHtml(badge.title)}" loading="lazy"></div>
            <div class="badge-copy">
              <span>${escapeHtml(badge.issuer)}</span>
              <h3>${escapeHtml(badge.title)}</h3>
              <p>${escapeHtml(badge.note)}</p>
              <small>${escapeHtml(badge.date)} · ${escapeHtml(section.verifyLabel)}</small>
            </div>
          </a>
        `).join("")}
      </div>
      <div class="certification-list">
        ${section.certifications.map((item, index) => `<div class="certification-item"><span>${String(index + 1).padStart(2, "0")}</span><p>${escapeHtml(item)}</p></div>`).join("")}
      </div>
    </div>
  `;
}

// Render the poetry collection exactly in the requested editorial form.
function renderCreative() {
  // Read the creative-work configuration from the single content source.
  const section = content.creative;
  // Render the poetry section as a split editorial composition with the replaceable cover on the left.
  document.querySelector('[data-section="creative"]').innerHTML = `
    <div class="creative-inner">
      <div class="creative-grid">
        <div class="creative-cover-column">
          <div class="creative-cover-frame">
            <img class="creative-cover" src="${escapeHtml(section.coverImage)}" alt="${escapeHtml(section.coverAlt)}" loading="lazy">
          </div>
        </div>
        <div class="creative-copy">
          <span class="creative-label">${escapeHtml(section.label)}</span>
          <p class="creative-kicker">${escapeHtml(section.kicker)}</p>
          <h2>${escapeHtml(section.title)}</h2>
          <p class="creative-author">${escapeHtml(section.author)}</p>
          <div class="creative-lines">${section.lines.map((line) => `<strong>${escapeHtml(line)}</strong>`).join("")}</div>
          <p class="creative-status">${escapeHtml(section.status)}</p>
        </div>
      </div>
    </div>
  `;
}

// Render the final contact CTA.
function renderContact() {
  // Read the contact configuration.
  const section = content.contact;
  // Render the CTA and use the same configured email as the hero.
  document.querySelector('[data-section="contact"]').innerHTML = `
    <div class="contact-inner">
      <span class="section-kicker contact-kicker"><span>${escapeHtml(section.label)}</span></span>
      <h2>${escapeHtml(section.title)}</h2>
      <p>${escapeHtml(section.body)}</p>
      <a class="cta-button" href="mailto:${escapeHtml(content.hero.email)}">${escapeHtml(section.button)}</a>
      <div class="contact-meta"><a href="mailto:${escapeHtml(content.hero.email)}">${escapeHtml(content.hero.email)}</a><a href="${escapeHtml(content.hero.linkedin)}" target="_blank" rel="noopener noreferrer">${escapeHtml(content.hero.linkedin.replace(/^https?:\/\//, ""))}</a><span>${escapeHtml(content.hero.location)}</span></div>
    </div>
  `;
}

// Render the footer from configuration.
function renderFooter() {
  // Build the footer from the central configuration.
  document.querySelector("[data-footer]").innerHTML = `
    <div class="footer-inner">
      <span>${escapeHtml(content.footer.copyright)}</span>
      <span>${escapeHtml(content.footer.line)}</span>
      <span>${escapeHtml(content.footer.location)}</span>
    </div>
  `;
}

// Convert a numeric frame index into the deterministic asset URL.
function frameUrl(index) {
  // Use one-based filenames with four digits because that matches the supplied extraction.
  return `frames/frame-${String(index + 1).padStart(4, "0")}.jpg`;
}

// Load one frame into a bounded HTMLImageElement cache.
function loadFrame(index) {
  // Return a cached image immediately when it has already loaded.
  if (imageCache.has(index)) return Promise.resolve(imageCache.get(index));
  // Reuse an existing request when the same frame is already loading.
  if (loadingFrames.has(index)) return loadingFrames.get(index);
  // Create the browser-native image loader so local file:// deployments work without fetch/CORS restrictions.
  const promise = new Promise((resolve, reject) => {
    // Create an isolated image element that never needs to enter the document.
    const image = new Image();
    // Do not set crossOrigin for local file:// usage because file URLs do not need CORS and some browsers reject anonymous CORS requests for local assets.
    if (window.location.protocol !== "file:") image.crossOrigin = "anonymous";
    // Ask the browser to decode the JPEG asynchronously where supported.
    image.decoding = "async";
    // Keep the image request eligible for normal browser caching.
    image.loading = "eager";
    // Resolve only after the image bytes have successfully loaded.
    image.onload = () => {
      // The onload event already guarantees that the browser has received a complete image resource; avoid awaiting image.decode() because some browsers can leave decode promises pending for large animated scroll sequences.
      // Store the ready image in the bounded cache.
      imageCache.set(index, image);
      // Remove the completed request from the in-flight registry.
      loadingFrames.delete(index);
      // Evict distant images so memory remains bounded during long sessions.
      evictDistantFrames(index);
      // Paint the frame immediately when the visitor is currently asking for it.
      if (requestedFrame === index) drawFrame(index);
      // Return the ready image to the caller.
      resolve(image);
    };
    // Remove failed requests so the same frame can be retried later.
    image.onerror = () => {
      // Remove the failed request from the in-flight registry.
      loadingFrames.delete(index);
      // Reject with an actionable asset-path error.
      reject(new Error(`Frame ${index + 1} could not be loaded from ${frameUrl(index)}.`));
    };
    // Assign the deterministic frame path only after the handlers are attached.
    image.src = frameUrl(index);
  });
  // Store the in-flight promise before returning it.
  loadingFrames.set(index, promise);
  // Return the shared promise.
  return promise;
}

// Evict loaded images that are far from the current frame to keep memory predictable.
function evictDistantFrames(centerIndex) {
  // Return early when the cache is already within its configured memory target.
  if (imageCache.size <= MAX_DECODED_FRAMES) return;
  // Sort cached indexes by distance from the current frame.
  const candidates = [...imageCache.keys()].sort((a, b) => Math.abs(b - centerIndex) - Math.abs(a - centerIndex));
  // Remove the farthest entries until the cache reaches its target size.
  while (imageCache.size > MAX_DECODED_FRAMES && candidates.length) {
    // Select the farthest cached frame.
    const index = candidates.shift();
    // Remove the image reference so the browser can reclaim its decoded memory.
    imageCache.delete(index);
  }
}

// Draw a loaded image using a cover calculation that preserves the supplied Earth aspect ratio.
function drawFrame(index) {
  // Keep a single bad frame or browser canvas issue from stopping subsequent scroll updates.
  try {
  // Read the requested image from the cache.
  const image = imageCache.get(index);
  // Stop when the requested frame has not finished loading.
  if (!image) return;
  // Swap the native image layer immediately; this guarantees the Earth remains visible even if a canvas feature is unavailable.
  const source = frameUrl(index);
  if (frameImage.getAttribute("src") !== source) frameImage.src = image.src;
  // Read the canvas CSS dimensions.
  const width = canvas.clientWidth;
  // Read the canvas CSS height.
  const height = canvas.clientHeight;
  // Clear the previous frame with the same deep-space base used by the source artwork.
  context.fillStyle = "#02050a";
  // Paint the complete canvas background.
  context.fillRect(0, 0, width, height);
  // Calculate the scale required to cover the viewport without stretching.
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  // Calculate the scaled source width.
  const scaledWidth = image.naturalWidth * scale;
  // Calculate the scaled source height.
  const scaledHeight = image.naturalHeight * scale;
  // Center the scaled source horizontally.
  const x = (width - scaledWidth) / 2;
  // Center the scaled source vertically.
  const y = (height - scaledHeight) / 2;
  // Draw the loaded Earth frame.
  context.drawImage(image, x, y, scaledWidth, scaledHeight);
  // Record the frame that is currently visible.
  currentFrame = index;
  // Re-evaluate navigation contrast whenever the Earth frame changes.
  updateNavigationContrast();
  } catch (error) {
    console.warn(`Could not draw Earth frame ${index + 1}:`, error);
  }
}

// Prepare the canvas resolution for the current viewport.
function resizeCanvas() {
  // Read the CSS dimensions of the canvas.
  const width = canvas.clientWidth;
  // Read the CSS height of the canvas.
  const height = canvas.clientHeight;
  // Cap device pixel ratio at two to balance sharpness and memory.
  canvasRatio = Math.min(window.devicePixelRatio || 1, 2);
  // Set the internal pixel width.
  canvas.width = Math.max(1, Math.round(width * canvasRatio));
  // Set the internal pixel height.
  canvas.height = Math.max(1, Math.round(height * canvasRatio));
  // Scale the context so drawing coordinates continue to use CSS pixels.
  context.setTransform(canvasRatio, 0, 0, canvasRatio, 0, 0);
  // Redraw the current frame after resizing when it is already decoded.
  if (currentFrame >= 0) drawFrame(currentFrame);
}

// Determine which frame corresponds to the current scroll position.
function getScrollState() {
  // Read the hero's viewport-relative rectangle.
  const rect = heroSection.getBoundingClientRect();
  // Calculate the exact scroll distance represented by the sticky hero.
  const distance = Math.max(1, heroSection.offsetHeight - window.innerHeight);
  // Clamp the travelled distance to the hero's scroll runway.
  const travelled = Math.min(Math.max(-rect.top, 0), distance);
  // Convert the travelled distance into normalized progress.
  const progress = travelled / distance;
  // Convert progress into a deterministic frame index.
  const frame = Math.min(FRAME_COUNT - 1, Math.round(progress * (FRAME_COUNT - 1)));
  // Return both values so UI and renderer stay synchronized.
  return { progress, frame };
}

// Request the current frame and a small predictive neighborhood around it.
function requestFrameNeighborhood(centerIndex) {
  // Create a prioritized list beginning with the exact frame the visitor currently needs.
  const indexes = [centerIndex];
  // Add a small forward window because visitors commonly scroll downward.
  for (let offset = 1; offset <= 3; offset += 1) indexes.push(Math.min(FRAME_COUNT - 1, centerIndex + offset));
  // Add a small backward window so reverse scrolling remains responsive.
  for (let offset = 1; offset <= 2; offset += 1) indexes.push(Math.max(0, centerIndex - offset));
  // Remove duplicates before starting asynchronous requests.
  [...new Set(indexes)].forEach((index) => {
    // Request each frame without blocking the scroll handler.
    loadFrame(index).catch((error) => console.warn("Frame preload failed:", error));
  });
}

// Draw the closest already-loaded frame when the exact requested frame is still decoding.
function drawNearestLoadedFrame(targetIndex) {
  // Draw the exact target immediately when it is ready.
  if (imageCache.has(targetIndex)) {
    drawFrame(targetIndex);
    return;
  }
  // Stop without changing the canvas when no frame has loaded yet.
  if (!imageCache.size) return;
  // Find the loaded frame with the smallest distance from the requested position.
  const nearest = [...imageCache.keys()].sort((a, b) => Math.abs(a - targetIndex) - Math.abs(b - targetIndex))[0];
  // Draw the nearest available frame so fast scrolling never produces a frozen/blank hero.
  drawFrame(nearest);
}

// Update the canvas from scroll progress on the browser's animation clock.
function updateFromScroll() {
  // Cancel a pending render so multiple scroll events collapse into one frame.
  cancelAnimationFrame(animationFrameId);
  // Schedule one update for the next paint opportunity.
  animationFrameId = requestAnimationFrame(() => {
    // Read the current scroll-derived progress and frame.
    const state = getScrollState();
    // Store the frame as the latest requested target.
    requestedFrame = state.frame;
    // Update the visual progress bar without changing layout.
    progressBar.style.transform = `scaleX(${state.progress})`;
    // Stop animation updates when reduced motion is requested.
    if (reducedMotion) return;
    // Ask the loader for the current frame and nearby frames.
    requestFrameNeighborhood(requestedFrame);
    // Draw the exact frame when ready, otherwise show the nearest loaded frame until it arrives.
    drawNearestLoadedFrame(requestedFrame);
  });
}

// Initialize all content and the cinematic frame system.
async function initialize() {
  // Render metadata before the first visual paint when possible.
  renderMetadata();
  // Render navigation and branding.
  renderNavigation();
  // Render the cinematic hero.
  renderHero();
  // Render measurable impact.
  renderImpact();
  // Render selected systems.
  renderSystems();
  // Render the main career journey.
  renderExperience();
  // Render earlier engineering work.
  renderEarlyWork();
  // Render recognition and awards.
  renderRecognition();
  // Render achievements and community contribution.
  renderAchievements();
  // Render the expanded technical capability map.
  renderCapabilities();
  // Render credentials and badges.
  renderProof();
  // Render the poetry collection.
  renderCreative();
  // Render the contact CTA.
  renderContact();
  // Render the footer.
  renderFooter();
  // Configure the active-section glass indicator after navigation links exist.
  setupActiveNavigation();
  // Enable the subtle magnetic interaction on both sides of the floating navigation.
  setupMagneticNavigation();
  // Set the initial canvas size.
  resizeCanvas();
  // Load the first frame so the hero has a guaranteed visual starting point.
  try {
    await loadFrame(0);
    // Draw the initial frame immediately after it loads.
    drawFrame(0);
  } catch (error) {
    // Keep the page usable even if one browser blocks local image loading; later scroll requests can retry the frame.
    console.error("Initial Earth frame failed:", error);
  }
  // Prime the first portion of the animation before the visitor starts scrolling.
  requestFrameNeighborhood(0);
  // Update the frame when scrolling changes the hero progress.
  window.addEventListener("scroll", updateFromScroll, { passive: true });
  // Update the floating navigation compact state with the same scroll stream.
  window.addEventListener("scroll", updateNavigationScrollState, { passive: true });
  // Keep the canvas correctly sized on viewport changes.
  window.addEventListener("resize", resizeCanvas, { passive: true });
  // Run one initial scroll calculation in case the page was restored at a non-zero position.
  updateFromScroll();
  // Set the initial compact navigation state.
  updateNavigationScrollState();
}

// Start the application and surface any initialization error in the console for debugging.
initialize().catch((error) => console.error("Portfolio initialization failed:", error));

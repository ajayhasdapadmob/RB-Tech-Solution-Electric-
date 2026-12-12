
import { db } from "./firebase.js";

import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

console.log("ROSHANI POWER SERVICES Marketing JS Loaded");

/* =====================================
   CONFIGURATION
===================================== */

const MARKETING_COLLECTION = "marketingItems";

const SECTION_CONFIG = {
  companyNews: { grid: "companyNewsGrid" },
  brochures: { grid: "brochuresGrid" },
  videos: { grid: "videosGrid" },
  gallery: { grid: "galleryGrid" },
  printPress: { grid: "printPressGrid" }
};

const $ = id => document.getElementById(id);

/* =====================================
   TENANT SETTINGS
===================================== */

let marketingTenantId = "";
let marketingTenantUid = "";
let marketingWebsiteMode = "blocked";

const LEGACY_HOSTS = [
  "rb-tech-solution-camera-pluse.pages.dev",
  "rb-tech-solution-camera-pluse-pages.pages.dev",
  "ajayhasdapadmob.github.io",
  "localhost",
  "127.0.0.1"
];

/* =====================================
   COMMON HELPERS
===================================== */

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeURL(value) {
  try {
    if (value === null || value === undefined) return "";

    let raw = String(value).trim();

    if (!raw) return "";

    const markdownMatch = raw.match(
      /\]\(\s*<?(https?:\/\/[^)\s>]+)>?\s*\)/i
    );

    if (markdownMatch) {
      raw = markdownMatch[1];
    }

    raw = raw
      .replace(/^[\s"'`<\[]+/, "")
      .replace(/[\s"'`\]>]+$/, "");

    const url = new URL(raw);

    if (!["https:", "http:"].includes(url.protocol)) {
      return "";
    }

    return url.href;

  } catch {
    return "";
  }
}

function formatDate(value) {
  if (!value) return "";

  const date = value.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function getText(item = {}) {
  return item.description || item.content || "";
}

/* =====================================
   MEDIA DETECTION
===================================== */

function isVideoURL(value) {
  const url = safeURL(value);

  if (!url) return false;

  try {
    const parsed = new URL(url);
    const path = parsed.pathname.toLowerCase();

    return (
      /\.(mp4|webm|ogg|mov|m4v|m3u8)$/i.test(path) ||
      /\/video\/upload\//i.test(path)
    );

  } catch {
    return false;
  }
}

function hasVideoMetadata(item = {}) {
  const mime = String(
    item.mimeType ||
    item.fileType ||
    item.mediaType ||
    ""
  ).toLowerCase();

  return (
    mime.startsWith("video/") ||
    mime === "video"
  );
}

function isVideoItem(item = {}) {
  if (item.type === "videos") return true;

  if (hasVideoMetadata(item)) return true;

  return [
    item.videoUrl,
    item.video,
    item.videoFileUrl,
    item.mediaUrl,
    item.fileUrl,
    item.url
  ].some(isVideoURL);
}

/*
  Image URL:
  Video URL को image की तरह इस्तेमाल नहीं करेगा।
*/

function getImage(item = {}) {
  const fields = [
    item.thumbnailUrl,
    item.posterUrl,
    item.imageUrl,
    item.image,
    item.photo,
    item.downloadURL,
    item.downloadUrl,
    item.mediaUrl,
    item.fileUrl,
    item.url
  ];

  for (const value of fields) {
    const url = safeURL(value);

    if (url && !isVideoURL(url)) {
      return url;
    }
  }

  return "";
}

/*
  Video URL:
  पहले video-specific fields चेक होंगे।
  उसके बाद mediaUrl/fileUrl/url चेक होंगे।
*/

function getVideo(item = {}) {
  const videoFields = [
    item.videoUrl,
    item.video,
    item.videoFileUrl,
    item.mediaUrl,
    item.fileUrl,
    item.url,
    item.downloadURL,
    item.downloadUrl
  ];

  for (const value of videoFields) {
    const url = safeURL(value);

    if (!url) continue;

    if (isVideoURL(url)) {
      return url;
    }

    // Videos section या explicit video metadata में
    // mediaUrl को video URL माना जा सकता है।
    if (
      item.type === "videos" ||
      hasVideoMetadata(item)
    ) {
      if (
        value === item.videoUrl ||
        value === item.video ||
        value === item.videoFileUrl ||
        value === item.mediaUrl ||
        value === item.fileUrl
      ) {
        return url;
      }
    }
  }

  return "";
}

/* =====================================
   IMAGE FALLBACK
===================================== */

function showUnavailableImage(img) {
  if (
    !img ||
    !img.parentNode ||
    img.dataset.fallbackShown === "true"
  ) return;

  img.dataset.fallbackShown = "true";

  const placeholder = document.createElement("div");

  placeholder.className = "marketing-image-unavailable";
  placeholder.setAttribute("role", "img");
  placeholder.setAttribute(
    "aria-label",
    img.alt || "Image unavailable"
  );

  placeholder.textContent = "Image unavailable";

  placeholder.style.width = "100%";
  placeholder.style.height = img.style.height || "190px";
  placeholder.style.minHeight = "120px";
  placeholder.style.display = "grid";
  placeholder.style.placeItems = "center";
  placeholder.style.boxSizing = "border-box";
  placeholder.style.padding = "12px";
  placeholder.style.background = "#f1f5f3";
  placeholder.style.color = "#64748b";
  placeholder.style.fontSize = "14px";

  img.replaceWith(placeholder);
}

function attachImageFallback(img) {
  if (!img) return;

  img.addEventListener(
    "error",
    () => showUnavailableImage(img),
    { once: true }
  );

  if (img.complete && img.naturalWidth === 0) {
    showUnavailableImage(img);
  }
}

/* =====================================
   GALLERY DUPLICATE PROTECTION
===================================== */

function getGalleryImageKey(item = {}) {
  const publicId = String(item.publicId || "").trim();

  if (publicId) {
    return (
      (isVideoItem(item) ? "video:" : "image:") +
      publicId.toLowerCase()
    );
  }

  const media = isVideoItem(item)
    ? getVideo(item)
    : getImage(item);

  if (!media) return "";

  try {
    const url = new URL(media);

    return (
      (isVideoItem(item) ? "video:" : "image:") +
      url.hostname.toLowerCase() +
      url.pathname.toLowerCase()
    );

  } catch {
    return media.toLowerCase();
  }
}

function getUniqueGalleryItems(items = []) {
  const seen = new Set();
  const unique = [];

  items.forEach(item => {
    const key = getGalleryImageKey(item);

    if (!key || seen.has(key)) return;

    seen.add(key);
    unique.push(item);
  });

  return unique;
}

/* =====================================
   MARKETING VIEWER
===================================== */

function getViewerElements() {
  return {
    viewer: $("marketingViewer"),
    content: $("marketingViewerContent")
  };
}

function openMarketingViewer(html) {
  const { viewer, content } = getViewerElements();

  if (!viewer || !content) {
    console.warn("Marketing viewer elements not found");
    return;
  }

  content.innerHTML = html;

  content.querySelectorAll("img").forEach(attachImageFallback);

  viewer.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeMarketingViewer() {
  const { viewer, content } = getViewerElements();

  if (!viewer) return;

  viewer.classList.remove("active");

  if (content) {
    content.querySelectorAll("video").forEach(video => {
      video.pause();
      video.removeAttribute("src");
      video.querySelectorAll("source").forEach(source => {
        source.removeAttribute("src");
      });
      video.load();
    });

    content.innerHTML = "";
  }

  document.body.style.overflow = "";
}

/* =====================================
   ARTICLE VIEWER
===================================== */

function showArticle(item) {
  const title = escapeHTML(item.title || "Untitled");
  const description = escapeHTML(getText(item));
  const date = escapeHTML(formatDate(item.createdAt));
  const image = getImage(item);

  openMarketingViewer(`
    ${
      image
        ? `
          <img
            src="${escapeHTML(image)}"
            alt="${title}"
            style="width:100%;max-height:500px;object-fit:contain">
        `
        : ""
    }

    <h2>${title}</h2>

    ${date ? `<p>${date}</p>` : ""}

    <div style="text-align:left;line-height:1.8;white-space:pre-line">
      ${description}
    </div>
  `);
}

/* =====================================
   IMAGE VIEWER
===================================== */

function showImage(item) {
  const image = getImage(item);

  if (!image) {
    console.warn("Gallery image URL missing:", item);
    return;
  }

  openMarketingViewer(`
    <img
      src="${escapeHTML(image)}"
      alt="${escapeHTML(item.title || "Gallery image")}"
      style="width:100%;max-height:75vh;object-fit:contain">

    ${
      item.title
        ? `<h2>${escapeHTML(item.title)}</h2>`
        : ""
    }

    ${
      getText(item)
        ? `<p>${escapeHTML(getText(item))}</p>`
        : ""
    }
  `);
}

/* =====================================
   VIDEO VIEWER
===================================== */

function showVideo(item) {
  const video = getVideo(item);

  if (!video) {
    console.warn("Gallery video URL missing:", item);
    return;
  }

  const title = escapeHTML(item.title || "Video");
  const poster = getImage(item);

  openMarketingViewer(`
    <h2>${title}</h2>

    <video
      controls
      autoplay
      playsinline
      preload="metadata"
      ${
        poster
          ? `poster="${escapeHTML(poster)}"`
          : ""
      }
      style="width:100%;max-height:75vh;background:#000">

      <source src="${escapeHTML(video)}">

      Your browser does not support video playback.
    </video>

    ${
      getText(item)
        ? `<p>${escapeHTML(getText(item))}</p>`
        : ""
    }
  `);
}

/* =====================================
   CREATE MARKETING CARD
===================================== */

function createCard(item, type, index) {
  const title = escapeHTML(item.title || "Untitled");
  const description = escapeHTML(getText(item));

  const image = getImage(item);
  const videoURL = getVideo(item);

  const isVideo =
    type === "videos" ||
    (type === "gallery" && isVideoItem(item));

  const card = document.createElement("article");

  card.className = "marketing-item";
  card.dataset.marketingIndex = index;
  card.dataset.marketingType = type;

  if (item.productSource) {
    card.dataset.productSource = item.productSource;
  }

  let mediaHTML = "";

  if (isVideo) {
    mediaHTML = videoURL
      ? `
        <video
          controls
          muted
          playsinline
          preload="none"
          ${
            image
              ? `poster="${escapeHTML(image)}"`
              : ""
          }
          style="
            width:100%;
            height:220px;
            object-fit:contain;
            display:block;
            background:#000;
          ">
          <source src="${escapeHTML(videoURL)}">
          Your browser does not support video playback.
        </video>
      `
      : `
        <div class="marketing-video-unavailable">
          Video unavailable
        </div>
      `;

  } else if (image) {
    mediaHTML = `
      <img
        src="${escapeHTML(image)}"
        alt="${title}"
        loading="lazy"
        decoding="async"
        style="
          width:100%;
          height:220px;
          object-fit:contain;
          display:block;
          background:#f5f5f5;
        ">
    `;
  }

  let actionHTML = "";

  if (type === "brochures") {
    const fileURL = safeURL(
      item.pdfUrl ||
      item.mediaUrl ||
      item.fileUrl
    );

    actionHTML = fileURL
      ? `
        <a
          href="${escapeHTML(fileURL)}"
          target="_blank"
          rel="noopener noreferrer">
          View / Download PDF
        </a>
      `
      : "";
  }

  card.innerHTML = `
    <div class="marketing-item-media">
      ${mediaHTML}
    </div>

    <div class="marketing-item-body">
      <h3>${title}</h3>

      ${
        description && !isVideo
          ? `
            <p>
              ${
                description.length > 160
                  ? description.slice(0, 160) + "..."
                  : description
              }
            </p>
          `
          : ""
      }

      ${actionHTML}
    </div>
  `;

  const photo = card.querySelector("img");

  if (photo) {
    attachImageFallback(photo);
  }

  return card;
}

/* =====================================
   GALLERY SLIDER
   PHOTOS + VIDEOS
===================================== */

function renderGallerySlider(grid, items) {
  grid.innerHTML = "";

  const uniqueGallery = getUniqueGalleryItems(items);

  if (!uniqueGallery.length) {
    console.log("No valid Gallery media found");
    return;
  }

  const slider = document.createElement("div");
  slider.className = "marketing-gallery-slider";

  const viewport = document.createElement("div");
  viewport.className = "marketing-gallery-viewport";

  const track = document.createElement("div");
  track.className = "marketing-gallery-track";

  slider.style.position = "relative";
  slider.style.width = "100%";

  viewport.style.width = "100%";
  viewport.style.overflow = "hidden";

  track.style.display = "flex";
  track.style.gap = "20px";
  track.style.width = "100%";
  track.style.transition = "transform 0.5s ease";

  viewport.appendChild(track);
  slider.appendChild(viewport);
  grid.appendChild(slider);

  const cards = uniqueGallery.map((item, index) => {
    const card = createCard(item, "gallery", index);

    card.style.boxSizing = "border-box";
    card.style.minWidth = "0";
    card.style.overflow = "hidden";
    card.style.background = "#fff";

    return card;
  });

  let visibleCount = 3;
  let position = 0;
  let timer = null;
  let resizeTimer = null;

  const gap = 20;

  const left = document.createElement("button");
  left.type = "button";
  left.className = "marketing-arrow marketing-left";
  left.textContent = "❮";
  left.setAttribute("aria-label", "Previous media");

  const right = document.createElement("button");
  right.type = "button";
  right.className = "marketing-arrow marketing-right";
  right.textContent = "❯";
  right.setAttribute("aria-label", "Next media");

  [left, right].forEach(button => {
    button.style.position = "absolute";
    button.style.top = "50%";
    button.style.transform = "translateY(-50%)";
    button.style.zIndex = "10";
    button.style.width = "42px";
    button.style.height = "42px";
    button.style.border = "none";
    button.style.borderRadius = "50%";
    button.style.background = "#075b30";
    button.style.color = "#fff";
    button.style.fontSize = "22px";
    button.style.cursor = "pointer";
  });

  left.style.left = "10px";
  right.style.right = "10px";

  slider.append(left, right);

  function stopAuto() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function move(direction) {
    if (cards.length <= visibleCount) return;

    position += direction;

    if (position >= cards.length) position = 0;
    if (position < 0) position = cards.length - 1;

    const cardWidth = cards[0].offsetWidth + gap;

    track.style.transform =
      `translate3d(-${position * cardWidth}px,0,0)`;
  }

  function startAuto() {
    stopAuto();

    if (cards.length <= visibleCount) return;

    timer = setInterval(() => move(1), 4000);
  }

  function rebuild() {
    stopAuto();

    const width = viewport.clientWidth;

    if (!width) return;

    if (window.innerWidth <= 480) {
      visibleCount = 1;
    } else if (window.innerWidth <= 768) {
      visibleCount = 2;
    } else {
      visibleCount = 3;
    }

    visibleCount = Math.min(visibleCount, cards.length);
    position = 0;

    track.style.transition = "none";
    track.replaceChildren(...cards);

    const cardWidth =
      (width - gap * (visibleCount - 1)) / visibleCount;

    cards.forEach(card => {
      card.style.flex = `0 0 ${cardWidth}px`;
      card.style.width = `${cardWidth}px`;
    });

    track.style.transform = "translate3d(0,0,0)";

    requestAnimationFrame(() => {
      track.style.transition = "transform 0.5s ease";
    });

    const canMove = cards.length > visibleCount;

    left.style.display = canMove ? "block" : "none";
    right.style.display = canMove ? "block" : "none";

    startAuto();
  }

  left.addEventListener("click", () => move(-1));
  right.addEventListener("click", () => move(1));

  slider.addEventListener("mouseenter", stopAuto);
  slider.addEventListener("mouseleave", startAuto);

  track.addEventListener("click", event => {
    if (event.target.closest("a, button, video")) return;

    const card = event.target.closest(".marketing-item");

    if (!card) return;

    const index = Number(card.dataset.marketingIndex);
    const item = uniqueGallery[index];

    if (!item) return;

    if (isVideoItem(item)) {
      showVideo(item);
    } else {
      showImage(item);
    }
  });

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(rebuild, 200);
  });

  requestAnimationFrame(rebuild);

  console.log(
    "Gallery initialized:",
    uniqueGallery.length,
    "photos/videos"
  );
}

/* =====================================
   VIDEOS SECTION
   STATIC GRID - NO AUTOPLAY
===================================== */

function renderVideoGrid(grid, items) {
  grid.innerHTML = "";

  const validVideos = items.filter(item => {
    return Boolean(getVideo(item));
  });

  if (!validVideos.length) {
    console.log("No valid Videos found");
    return;
  }

  const container = document.createElement("div");

  container.className = "marketing-video-grid";

  container.style.display = "grid";
  container.style.gridTemplateColumns =
    "repeat(auto-fit,minmax(min(100%,280px),1fr))";
  container.style.gap = "22px";
  container.style.width = "100%";

  validVideos.forEach((item, index) => {
    const card = createCard(item, "videos", index);

    card.style.width = "100%";
    card.style.minWidth = "0";

    container.appendChild(card);
  });

  grid.appendChild(container);

  console.log(
    "Videos grid initialized:",
    validVideos.length,
    "videos"
  );
}

/* =====================================
   NORMAL CONTENT SLIDER
   NEWS / BROCHURES / PRINT PRESS
===================================== */

function renderNormalSlider(grid, type, items) {
  grid.innerHTML = "";

  if (!items.length) return;

  const slider = document.createElement("div");
  slider.className = "marketing-slider";

  const viewport = document.createElement("div");
  viewport.className = "marketing-slider-viewport";

  viewport.style.width = "100%";
  viewport.style.overflow = "hidden";

  const track = document.createElement("div");
  track.className = "marketing-slider-track";

  track.style.display = "flex";
  track.style.width = "max-content";

  const group1 = document.createElement("div");
  group1.className = "marketing-slider-group";

  group1.style.display = "flex";
  group1.style.gap = "20px";

  viewport.appendChild(track);
  slider.appendChild(viewport);
  grid.appendChild(slider);

  track.appendChild(group1);

  function fillGroup(group) {
    let index = 0;

    const targetWidth = Math.max(
      viewport.clientWidth + 300,
      900
    );

    while (
      group.scrollWidth < targetWidth ||
      group.children.length === 0
    ) {
      group.appendChild(
        createCard(
          items[index % items.length],
          type,
          index % items.length
        )
      );

      index++;

      if (index > 100) break;
    }
  }

  fillGroup(group1);

  const group2 = group1.cloneNode(true);
  group2.setAttribute("aria-hidden", "true");

  // Cloned cards do not contain active video players.
  track.appendChild(group2);

  const left = document.createElement("button");
  left.className = "marketing-arrow marketing-left";
  left.type = "button";
  left.textContent = "❮";
  left.setAttribute("aria-label", "Previous");

  const right = document.createElement("button");
  right.className = "marketing-arrow marketing-right";
  right.type = "button";
  right.textContent = "❯";
  right.setAttribute("aria-label", "Next");

  slider.append(left, right);

  let position = 0;
  let groupWidth = 0;
  let frameId = null;
  let lastTime = 0;
  let paused = false;

  const speed = 35;

  function measureSlider() {
    groupWidth = group1.getBoundingClientRect().width;

    if (!groupWidth) return;

    position = -groupWidth;

    track.style.transform =
      `translate3d(${position}px,0,0)`;
  }

  function animate(timestamp) {
    if (paused || !groupWidth) {
      frameId = null;
      return;
    }

    if (!lastTime) lastTime = timestamp;

    const elapsed = Math.min(timestamp - lastTime, 50);
    lastTime = timestamp;

    position += speed * elapsed / 1000;

    if (position >= 0) {
      position -= groupWidth;
    }

    track.style.transform =
      `translate3d(${position}px,0,0)`;

    frameId = requestAnimationFrame(animate);
  }

  function startSlider() {
    if (frameId || !groupWidth) return;

    paused = false;
    lastTime = 0;

    frameId = requestAnimationFrame(animate);
  }

  function stopSlider() {
    paused = true;

    if (frameId) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  function moveCard(direction) {
    const card = group1.querySelector(".marketing-item");

    if (!card || !groupWidth) return;

    const gap = 20;

    position += direction * (card.offsetWidth + gap);

    if (position >= 0) position -= groupWidth;
    if (position < -groupWidth) position += groupWidth;

    track.style.transform =
      `translate3d(${position}px,0,0)`;
  }

  left.addEventListener("click", () => moveCard(1));
  right.addEventListener("click", () => moveCard(-1));

  slider.addEventListener("mouseenter", stopSlider);
  slider.addEventListener("mouseleave", startSlider);

  track.addEventListener("click", event => {
    if (event.target.closest("a, button, video")) return;

    const card = event.target.closest(".marketing-item");

    if (!card) return;

    const index = Number(card.dataset.marketingIndex);
    const item = items[index];

    if (!item) return;

    if (
      type === "companyNews" ||
      type === "printPress"
    ) {
      showArticle(item);
    }
  });

  requestAnimationFrame(() => {
    measureSlider();
    startSlider();
  });

  window.addEventListener("resize", () => {
    stopSlider();
    measureSlider();
    startSlider();
  });
}

/* =====================================
   RENDER MARKETING SECTION
===================================== */

function renderSection(type, items) {
  const config = SECTION_CONFIG[type];

  if (!config) return;

  const grid = $(config.grid);

  if (!grid) {
    console.warn("Section element not found:", config.grid);
    return;
  }

  grid.innerHTML = "";

  const filtered = items
    .filter(item =>
      item.type === type &&
      item.active === true
    )
    .sort((a, b) => {
      const aTime = a.createdAt?.toMillis
        ? a.createdAt.toMillis()
        : new Date(a.createdAt || 0).getTime();

      const bTime = b.createdAt?.toMillis
        ? b.createdAt.toMillis()
        : new Date(b.createdAt || 0).getTime();

      return bTime - aTime;
    });

  if (!filtered.length) {
    console.log("No items for section:", type);
    return;
  }

  if (type === "gallery") {
    renderGallerySlider(grid, filtered);
    return;
  }

  if (type === "videos") {
    renderVideoGrid(grid, filtered);
    return;
  }

  renderNormalSlider(grid, type, filtered);
}


/* =====================================
   HOMEPAGE HERO SLIDER
   ALL SECTIONS IMAGES - NO VIDEOS
===================================== */

function renderHeroSlider(items) {
  const slider = $("heroMarketingSlider");

  if (!slider) {
    console.warn("heroMarketingSlider element not found");
    return;
  }

  // किसी भी section की active image शामिल होगी।
  // Products, News, Gallery, Brochures,
  // Print & Press और भविष्य के दूसरे sections भी।

  const allImages = items.filter(item => {
    if (item.active !== true) return false;

    // Videos Hero Slider में नहीं चलेंगे।
    if (isVideoItem(item)) return false;

    // केवल valid image URL शामिल होगी।
    return Boolean(getImage(item));
  });

  // Duplicate images हटाएँ।
  const mediaItems = getUniqueGalleryItems(allImages);

  slider.innerHTML = "";

  if (!mediaItems.length) {
    console.log("No homepage hero images available");
    return;
  }

  slider.style.position = "absolute";
  slider.style.inset = "0";
  slider.style.width = "100%";
  slider.style.height = "100%";
  slider.style.overflow = "hidden";

  let currentIndex = 0;
  let autoSlideTimer = null;

  const slides = [];

  mediaItems.forEach((item, index) => {
    const slide = document.createElement("div");

    slide.className = "hero-marketing-slide";

    const img = document.createElement("img");

    img.src = getImage(item);

    img.alt = item.title || "ROSHANI POWER SERVICES";

    img.loading = index === 0 ? "eager" : "lazy";
    img.decoding = "async";

    img.style.display = "block";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.maxWidth = "100%";
    img.style.maxHeight = "100%";
    img.style.objectFit = "contain";
    img.style.objectPosition = "center";
    img.style.opacity = "1";

    attachImageFallback(img);

    slide.appendChild(img);
    slider.appendChild(slide);

    slides.push(slide);
  });

  // केवल एक image होने पर भी वह दिखाई देगी।
  if (slides.length === 1) {
    slides[0].classList.add("active");
    return;
  }

  const previous = document.createElement("button");

  previous.type = "button";
  previous.className =
    "hero-marketing-arrow hero-marketing-prev";
  previous.textContent = "‹";
  previous.setAttribute("aria-label", "Previous slide");

  const next = document.createElement("button");

  next.type = "button";
  next.className =
    "hero-marketing-arrow hero-marketing-next";
  next.textContent = "›";
  next.setAttribute("aria-label", "Next slide");

  const dots = document.createElement("div");

  dots.className = "hero-marketing-dots";

  const dotButtons = slides.map((slide, index) => {
    const dot = document.createElement("button");

    dot.type = "button";
    dot.className = "hero-marketing-dot";

    dot.setAttribute(
      "aria-label",
      "Go to slide " + (index + 1)
    );

    dot.addEventListener("click", () => showSlide(index));

    dots.appendChild(dot);

    return dot;
  });

  slider.append(previous, next, dots);

  function showSlide(index) {
    clearTimeout(autoSlideTimer);

    currentIndex =
      (index + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      slide.classList.toggle("active", i === currentIndex);
    });

    dotButtons.forEach((dot, i) => {
      dot.classList.toggle("active", i === currentIndex);
    });

    autoSlideTimer = setTimeout(nextSlide, 5000);
  }

  function nextSlide() {
    showSlide(currentIndex + 1);
  }

  function previousSlide() {
    showSlide(currentIndex - 1);
  }

  previous.addEventListener("click", previousSlide);
  next.addEventListener("click", nextSlide);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(autoSlideTimer);
    } else {
      showSlide(currentIndex);
    }
  });

  showSlide(0);

  console.log(
    "Homepage hero slider initialized:",
    mediaItems.length,
    "unique images from all sections"
  );
}

/* =====================================
   OLD PRODUCT TO GALLERY
===================================== */

function convertOldProductToGallery(product) {
  const image = getImage(product);

  if (!image) return null;

  return {
    id: "website-product-" + product.id,
    type: "gallery",
    active: true,

    title:
      product.name ||
      product.productName ||
      product.title ||
      "Security Product",

    description: product.description || "",

    mediaUrl: image,
    publicId: product.publicId || "",

    productSource: "website",
    productId: product.id,

    createdAt: product.createdAt || null
  };
}

/* =====================================
   CUSTOMER PRODUCT TO GALLERY
===================================== */

function convertCustomerProductToGallery(product) {
  const image = getImage(product);

  if (!image) return null;

  return {
    id: "customer-product-" + product.id,
    type: "gallery",
    active: true,

    title:
      product.name ||
      product.productName ||
      product.title ||
      "Product",

    description: product.description || "",

    mediaUrl: image,
    publicId: product.publicId || "",

    productSource: "customer",
    productId: product.id,

    customerId: product.customerId || "",

    createdAt: product.createdAt || null
  };
}

/* =====================================
   RESOLVE CURRENT WEBSITE TENANT
===================================== */

async function resolveMarketingTenant() {
  const hostname = location.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const pathname = location.pathname.toLowerCase();

  marketingTenantId = "";
  marketingTenantUid = "";
  marketingWebsiteMode = "blocked";

  // ROSHANI POWER SERVICES GitHub Pages
  const isElectricalGitHubWebsite =
    hostname === "ajayhasdapadmob.github.io" &&
    pathname.startsWith("/rb-tech-solution-electric-/");

  if (isElectricalGitHubWebsite) {
    marketingTenantId = "roshanipowerservices";
    marketingWebsiteMode = "customer";

    console.log("Marketing tenant: ROSHANI POWER SERVICES");
    console.log("Tenant ID:", marketingTenantId);

    return true;
  }

  // Existing legacy RB Tech website
  const isLegacyWebsite =
    hostname === "rb-tech-solution-camera-pluse.pages.dev" ||
    hostname === "rb-tech-solution-camera-pluse-pages.pages.dev" ||
    (
      hostname === "ajayhasdapadmob.github.io" &&
      pathname.startsWith("/rb-tech-solution-camera-pluse/")
    ) ||
    hostname === "localhost" ||
    hostname === "127.0.0.1";

  if (isLegacyWebsite) {
    marketingWebsiteMode = "legacy";
    marketingTenantId = "customer1";

    console.log("Marketing tenant: customer1");
    return true;
  }

  // Other customer custom domains
  try {
    const websiteRef = doc(db, "publicWebsites", hostname);
    const websiteSnap = await getDoc(websiteRef);

    if (!websiteSnap.exists()) {
      console.error("Website mapping not found:", hostname);
      return false;
    }

    const websiteData = websiteSnap.data();

    if (
      websiteData.active !== true ||
      (
        websiteData.domainVerified !== true &&
        websiteData.domainVerificationStatus !== "verified"
      )
    ) {
      console.error("Website is inactive or not verified:", hostname);
      return false;
    }

    const mappedDomain = String(
      websiteData.domain || hostname
    ).toLowerCase().replace(/^www\./, "");

    if (mappedDomain !== hostname) {
      console.error("Domain mismatch:", hostname);
      return false;
    }

    if (
      typeof websiteData.customerId !== "string" ||
      !websiteData.customerId.trim()
    ) {
      console.error("Customer ID missing in public mapping");
      return false;
    }

    marketingTenantId = websiteData.customerId.trim();
    marketingWebsiteMode = "customer";

    console.log("Marketing tenant:", marketingTenantId);

    return true;

  } catch (error) {
    console.error("Domain mapping error:", error);
    return false;
  }
}

/* =====================================
   LOAD TENANT-SPECIFIC DATA
===================================== */

async function loadMarketingContent() {
  const allGrids = Object.values(SECTION_CONFIG)
    .map(config => $(config.grid))
    .filter(Boolean);

  const heroSlider = $("heroMarketingSlider");

  if (!allGrids.length && !heroSlider) {
    console.warn("Marketing section elements not found");
    return;
  }

  try {
    const tenantResolved = await resolveMarketingTenant();

    if (!tenantResolved) {
      allGrids.forEach(grid => {
        grid.innerHTML = "";
      });

      if (heroSlider) {
        heroSlider.innerHTML = "";
      }

      console.error(
        "Website blocked: tenant could not be verified."
      );

      return;
    }

    let marketingItems = [];
    let oldProducts = [];
    let customerProducts = [];

    /* =====================================
       LEGACY WEBSITE
       customerId = customer1
    ===================================== */

    if (marketingWebsiteMode === "legacy") {
      const results = await Promise.allSettled([
        getDocs(
          query(
            collection(db, MARKETING_COLLECTION),
            where("customerId", "==", "customer1"),
            where("active", "==", true)
          )
        ),

        getDocs(
          query(
            collection(db, "products"),
            where("active", "==", true)
          )
        ),

        getDocs(
          query(
            collection(db, "customerProducts"),
            where("customerId", "==", "customer1"),
            where("active", "==", true)
          )
        )
      ]);

      if (results[0].status === "fulfilled") {
        marketingItems = results[0].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
      } else {
        console.error("Legacy marketing error:", results[0].reason);
      }

      if (results[1].status === "fulfilled") {
        oldProducts = results[1].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
      } else {
        console.error("Legacy products error:", results[1].reason);
      }

      if (results[2].status === "fulfilled") {
        customerProducts = results[2].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
      } else {
        console.error("Legacy customer products error:", results[2].reason);
      }
    }

    /* =====================================
       ROSHANI / OTHER CUSTOMER WEBSITE
       Only current customer ID
    ===================================== */

    else if (marketingWebsiteMode === "customer") {
      const results = await Promise.allSettled([
        getDocs(
          query(
            collection(db, MARKETING_COLLECTION),
            where("customerId", "==", marketingTenantId),
            where("active", "==", true)
          )
        ),

        getDocs(
          query(
            collection(db, "customerProducts"),
            where("customerId", "==", marketingTenantId),
            where("active", "==", true)
          )
        )
      ]);

      if (results[0].status === "fulfilled") {
        marketingItems = results[0].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
      } else {
        console.error("Customer marketing error:", results[0].reason);
      }

      if (results[1].status === "fulfilled") {
        customerProducts = results[1].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
      } else {
        console.error("Customer products error:", results[1].reason);
      }

      // Customer website पर पुराने RB products नहीं लोड होंगे।
      oldProducts = [];
    }

    /* =====================================
       CONVERT PRODUCTS TO GALLERY
    ===================================== */

    const oldProductGallery = oldProducts
      .map(convertOldProductToGallery)
      .filter(Boolean);

    const customerProductGallery = customerProducts
      .map(convertCustomerProductToGallery)
      .filter(Boolean);

    const allMarketingItems = [
      ...marketingItems,
      ...oldProductGallery,
      ...customerProductGallery
    ];

    /* =====================================
       HERO
    ===================================== */

    renderHeroSlider(allMarketingItems);

    /* =====================================
       ALL MARKETING SECTIONS
    ===================================== */

    Object.keys(SECTION_CONFIG).forEach(type => {
      renderSection(type, allMarketingItems);
    });

    /* =====================================
       DEBUG INFORMATION
    ===================================== */

    console.log("Website mode:", marketingWebsiteMode);
    console.log("Tenant ID:", marketingTenantId);

    console.log("Marketing items:", marketingItems.length);
    console.log("Old products:", oldProducts.length);
    console.log("Customer products:", customerProducts.length);

    console.log("Old product gallery:", oldProductGallery.length);
    console.log("Customer product gallery:", customerProductGallery.length);

    const finalGallery = getUniqueGalleryItems(
      allMarketingItems.filter(item =>
        item.type === "gallery" &&
        item.active === true
      )
    );

    console.log("Final unique Gallery media:", finalGallery.length);

    console.log(
      "Gallery videos:",
      finalGallery.filter(isVideoItem).length
    );

    console.log(
      "Gallery photos:",
      finalGallery.filter(item => !isVideoItem(item)).length
    );

    console.log(
      "Videos section:",
      allMarketingItems.filter(item =>
        item.type === "videos" &&
        item.active === true &&
        Boolean(getVideo(item))
      ).length
    );

  } catch (error) {
    console.error("Marketing loading error:", error);

    allGrids.forEach(grid => {
      grid.innerHTML =
        "<p>Unable to load content. Please try again later.</p>";
    });

    if (heroSlider) {
      heroSlider.innerHTML = "";
    }
  }
}

/* =====================================
   VIEWER CLOSE EVENTS
===================================== */

$("closeMarketingViewer")?.addEventListener(
  "click",
  closeMarketingViewer
);

$("marketingViewer")?.addEventListener(
  "click",
  event => {
    if (event.target.id === "marketingViewer") {
      closeMarketingViewer();
    }
  }
);

document.addEventListener("keydown", event => {
  if (
    event.key === "Escape" &&
    $("marketingViewer")?.classList.contains("active")
  ) {
    closeMarketingViewer();
  }
});

/* =====================================
   START
===================================== */

loadMarketingContent();

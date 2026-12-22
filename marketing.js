import { db } from "./firebase.js";

import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

console.log("RB Marketing JS Loaded Successfully");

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
   WEBSITE IMAGES
===================================== */

const WEBSITE_SLIDER_IMAGES = [
  {
    title: "Company Image",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/WhatsApp%20Image%202026-12-16%20at%206.08.15%20PM.jpeg"
  },
  {
    title: "Electrical Image",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/images.jfif"
  },
  {
    title: "Company Logo",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/imagesroshani-power-services-logo.webp"
  },
  {
    title: "Company Icon",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/roshani-power-services-icon.png"
  },
  {
    title: "Image 1",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/unnamed.webp"
  },
  {
    title: "Image 2",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/unnamed%20(1).webp"
  },
  {
    title: "Image 3",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/unnamed%20(2).webp"
  },
  {
    title: "Image 4",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/unnamed%20(3).webp"
  },
  {
    title: "Image 5",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/unnamed%20(4).webp"
  },
  {
    title: "Image 6",
    type: "gallery",
    active: true,
    mediaUrl: "https://roshanipowerservices.com/images/unnamed%20(5).webp"
  }
];
/* =====================================
   TENANT / DOMAIN SETTINGS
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
   COMMON FUNCTIONS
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

/*
  URL handling:
  - Normal HTTP/HTTPS URL
  - Markdown link
  - URL inside quotes
  - URL inside angle brackets
*/

function showUnavailableImage(img) {
  if (!img || !img.parentNode || img.dataset.fallbackShown === "true") return;

  img.dataset.fallbackShown = "true";

  const placeholder = document.createElement("div");
  placeholder.className = "marketing-image-unavailable";
  placeholder.setAttribute("role", "img");
  placeholder.setAttribute("aria-label", img.alt || "Image unavailable");
  placeholder.textContent = "Image unavailable";

  placeholder.style.width = img.style.width || "100%";
  placeholder.style.height = img.style.height || "190px";
  placeholder.style.minHeight = "120px";
  placeholder.style.display = "grid";
  placeholder.style.placeItems = "center";
  placeholder.style.boxSizing = "border-box";
  placeholder.style.padding = "12px";
  placeholder.style.background = "#f1f5f3";
  placeholder.style.color = "#64748b";
  placeholder.style.fontSize = "14px";
  placeholder.style.textAlign = "center";

  img.replaceWith(placeholder);
}

function attachImageFallback(img) {
  if (!img) return;
  img.addEventListener("error", () => showUnavailableImage(img), { once: true });
  if (img.getAttribute("src") && img.complete && img.naturalWidth === 0) {
  showUnavailableImage(img);
}

function safeURL(value) {
  try {
    if (value === null || value === undefined) return "";

    let raw = String(value).trim();

    if (!raw) return "";

    // Markdown link: [Image](https://example.com/image.jpg)
    const markdownMatch = raw.match(
      /\]\(\s*<?(https?:\/\/[^)\s>]+)>?\s*\)/i
    );

    if (markdownMatch) {
      raw = markdownMatch[1];
    }

    // Remove surrounding quotes and brackets
    raw = raw
      .replace(/^[\s"'`<\[]+/, "")
      .replace(/[\s"'`\]>]+$/, "");

    // URL must be absolute HTTP or HTTPS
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

function getText(item) {
  return item.description || item.content || "";
}

/*
  IMPORTANT FIX:
  हर image field को अलग-अलग validate किया जाता है।
  किसी एक गलत URL के कारण बाकी सही URL skip नहीं होंगे।
*/

function getImage(item = {}) {
  const imageFields = [
    item.thumbnailUrl,
    item.mediaUrl,
    item.imageUrl,
    item.image,
    item.photo,
    item.fileUrl,
    item.downloadURL,
    item.downloadUrl,
    item.url
  ];

  for (const value of imageFields) {
    const url = safeURL(value);

    if (url) return url;
  }

  return "";
}


function getVideo(item = {}) {
  const videoFields = [
    item.videoUrl,
    item.mediaUrl,
    item.fileUrl,
    item.downloadURL,
    item.downloadUrl,
    item.url
  ];

  for (const value of videoFields) {
    const url = safeURL(value);
    if (url) return url;
  }

  return "";
}


/* =====================================
   GALLERY DUPLICATE PROTECTION
===================================== */

function getGalleryImageKey(item) {
  const publicId = String(item?.publicId || "").trim();

  if (publicId) {
    return "cloudinary:" + publicId.toLowerCase();
  }

  // Use the same reliable image URL selector
  const image = getImage(item);

  if (!image) return "";

  try {
    const url = new URL(image);

    return (
      url.hostname.toLowerCase() +
      url.pathname.toLowerCase()
    );

  } catch {
    return image.toLowerCase();
  }
}

function getUniqueGalleryItems(items = []) {
  const seen = new Set();
  const unique = [];

  items.forEach(item => {
    const key = getGalleryImageKey(item);

    // No valid image URL: don't show an empty gallery card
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
      video.load();
    });

    content.innerHTML = "";
  }

  document.body.style.overflow = "";
}

/* =====================================
   SHOW ARTICLE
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
   SHOW GALLERY IMAGE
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
   SHOW VIDEO
===================================== */

function showVideo(item) {
  const video = getVideo(item);

  if (!video) return;

  const title = escapeHTML(item.title || "Video");
  const poster = getImage(item);

  openMarketingViewer(`
    <h2>${title}</h2>

    <video
      controls
      autoplay
      playsinline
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

  const card = document.createElement("article");

  card.className = "marketing-item";
  card.dataset.marketingIndex = index;
  card.dataset.marketingType = type;

  if (item.productSource) {
    card.dataset.productSource = item.productSource;
  }

  let mediaHTML = "";

  if (type === "videos") {
    const videoURL = getVideo(item);

    mediaHTML = videoURL
      ? `
        <video
          data-src="${escapeHTML(videoURL)}"
          ${
            image
              ? `poster="${escapeHTML(image)}"`
              : ""
          }
          muted
          playsinline
          preload="none"
          disablepictureinpicture
          style="width:100%;height:190px;object-fit:cover;background:#000">
        </video>
      `
      : `
        <div style="height:190px;display:grid;place-items:center;background:#edf5ee">
          Video unavailable
        </div>
      `;
  } else if (image) {
    mediaHTML = `
      <img
        src="${escapeHTML(image)}"
        alt="${title}"
        loading="lazy"
        style="width:100%;height:190px;object-fit:cover;display:block">
    `;
  }

  let actionHTML = "";

  if (type === "brochures") {
    const fileURL = safeURL(
      item.mediaUrl ||
      item.fileUrl ||
      item.pdfUrl
    );

    actionHTML = fileURL
      ? `
        <a
          href="${escapeHTML(fileURL)}"
          target="_blank"
          rel="noopener">
          View / Download PDF
        </a>
      `
      : "";
  }

  card.innerHTML = `
    ${mediaHTML}

    <div class="marketing-item-body">
      <h3>${title}</h3>

      ${
        type !== "videos" && description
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


  // Replace failed marketing images with a clean placeholder.
  const photo = card.querySelector("img");
  if (photo) {
    photo.style.cursor = "pointer";
    attachImageFallback(photo);
  }

  return card;
}

/* =====================================
   GALLERY SLIDER
===================================== */

function renderGallerySlider(grid, items) {
  grid.innerHTML = "";

  const uniqueGallery = getUniqueGalleryItems(items);

  if (!uniqueGallery.length) {
    console.log("No valid Gallery images found");
    return;
  }

  const slider = document.createElement("div");
  slider.className = "marketing-gallery-slider";

  slider.style.position = "relative";
  slider.style.width = "100%";

  const viewport = document.createElement("div");
  viewport.className = "marketing-gallery-viewport";

  viewport.style.width = "100%";
  viewport.style.overflow = "hidden";

  const track = document.createElement("div");
  track.className = "marketing-gallery-track";

  track.style.display = "flex";
  track.style.gap = "20px";
  track.style.width = "100%";
  track.style.transition = "transform 0.6s ease";
  track.style.willChange = "transform";

  viewport.appendChild(track);
  slider.appendChild(viewport);
  grid.appendChild(slider);

  const cards = uniqueGallery.map((item, index) => {
    const card = createCard(item, "gallery", index);

    card.style.boxSizing = "border-box";
    card.style.minWidth = "0";
    card.style.overflow = "hidden";

    const photo = card.querySelector("img");

card.style.display = "block";
card.style.visibility = "visible";
card.style.opacity = "1";
card.style.background = "#ffffff";
card.style.minHeight = "230px";

if (photo) {
  photo.style.width = "100%";
  photo.style.height = "190px";
  photo.style.objectFit = "contain";
  photo.style.display = "block";
  photo.style.visibility = "visible";
  photo.style.opacity = "1";
  photo.style.background = "#f5f5f5";
  photo.style.cursor = "pointer";

  attachImageFallback(photo);
}
    return card;
  });

  let visibleCount = 3;
  let position = 0;
  let timer = null;

  const gap = 20;

  const left = document.createElement("button");
  left.type = "button";
  left.className = "marketing-arrow marketing-left";
  left.textContent = "❮";
  left.setAttribute("aria-label", "Previous photo");

  const right = document.createElement("button");
  right.type = "button";
  right.className = "marketing-arrow marketing-right";
  right.textContent = "❯";
  right.setAttribute("aria-label", "Next photo");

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

    if (position >= cards.length) {
      position = 0;
    }

    if (position < 0) {
      position = cards.length - 1;
    }

    const cardWidth = cards[0].offsetWidth + gap;

    track.style.transform =
      `translate3d(-${position * cardWidth}px,0,0)`;
  }

  function startAuto() {
    stopAuto();

    if (cards.length <= visibleCount) return;

    timer = setInterval(() => {
      move(1);
    }, 3000);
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
      track.style.transition = "transform 0.6s ease";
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
    if (event.target.closest("a, button")) return;

    const card = event.target.closest(".marketing-item");

    if (!card) return;

    const index = Number(card.dataset.marketingIndex);
    const item = uniqueGallery[index];

    if (item) showImage(item);
  });

  let resizeTimer = null;

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(rebuild, 200);
  });

  requestAnimationFrame(rebuild);

  console.log(
    "Gallery slider initialized:",
    uniqueGallery.length,
    "unique photos"
  );
}

/* =====================================
   OTHER SECTION SLIDER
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
  track.style.willChange = "transform";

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

      if (index > 500) break;
    }
  }

  fillGroup(group1);

  const group2 = group1.cloneNode(true);
  group2.setAttribute("aria-hidden", "true");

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

    const gap = parseFloat(
      getComputedStyle(group1).columnGap
    ) || 20;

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
    const card = event.target.closest(".marketing-item");

    if (!card) return;

    const clickedImage = event.target.closest("img");
const clickedVideo = event.target.closest("video");

if (!clickedImage && !clickedVideo) return;

const index = Number(card.dataset.marketingIndex);
const item = items[index];

if (!item) return;
    if (type === "companyNews" || type === "printPress") {
      showArticle(item);
    }

    if (type === "videos") {
      showVideo(item);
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

  renderNormalSlider(grid, type, filtered);
}

/* =====================================
   HOMEPAGE HERO SLIDER
===================================== */


function renderHeroSlider(items = []) {
  const slider = $("heroMarketingSlider");

  if (!slider) return;

  const mediaItems = items.filter(item => {
    console.log("HERO TEST - Total items:", items.length);
    console.log("HERO TEST - Valid images:", mediaItems.length);
   console.log("HERO TEST - Slider element:", slider);
    const type = String(item.type || "").trim().toLowerCase();

    if (item.active !== true) return false;

    if (type === "videos") return Boolean(getVideo(item));
    if (type === "gallery") return Boolean(getImage(item));

    return false;
  });

  if (!mediaItems.length) return;

if (slider._heroCleanup) {
  slider._heroCleanup();
}

slider.innerHTML = "";

let currentIndex = 0;
let autoSlideTimer = null;

  const slides = [];
  function updateHeroRatio(media) {
  const width = media.tagName === "VIDEO"
    ? media.videoWidth
    : media.naturalWidth;

  const height = media.tagName === "VIDEO"
    ? media.videoHeight
    : media.naturalHeight;

  if (!width || !height) return;

  slider.style.aspectRatio = `${width} / ${height}`;
}
  // Create all slides
  mediaItems.forEach((item, index) => {
    const type = String(item.type || "").trim().toLowerCase();

    const slide = document.createElement("div");
    slide.className = "hero-marketing-slide";

    const media = type === "videos"
      ? document.createElement("video")
      : document.createElement("img");
       media.addEventListener(
  type === "videos" ? "loadedmetadata" : "load",
  () => {
    if (index === currentIndex) {
      updateHeroRatio(media);
    }
  }
);
    if (type === "videos") {
      media.dataset.src = getVideo(item);
      media.muted = true;
      media.defaultMuted = true;
      media.controls = true;
      media.playsInline = true;
      media.preload = "none";
      media.loop = false;

      const poster = getImage(item);
      if (poster) media.poster = poster;

      media.addEventListener("ended", () => {
        if (index === currentIndex) nextSlide();
      });
    } else {
  media.dataset.src = getImage(item);
  media.alt = item.title || "Gallery image";

  media.loading = index === 0 ? "eager" : "lazy";
  media.decoding = "async";

  if (index === 0) {
    media.fetchPriority = "high";
  } else {
    media.fetchPriority = "low";
  }

  attachImageFallback(media);
}
    // Force media to fit completely inside its slide.
    media.style.setProperty("display", "block", "important");
    media.style.setProperty("width", "100%", "important");
    media.style.setProperty("height", "100%", "important");
    media.style.setProperty("max-width", "100%", "important");
    media.style.setProperty("max-height", "100%", "important");
    media.style.setProperty("object-fit", "fill", "important");
    media.style.setProperty("object-position", "center center", "important");
    media.style.setProperty("position", "relative", "important");
    media.style.setProperty("inset", "auto", "important");
    media.style.setProperty("left", "auto", "important");
    media.style.setProperty("right", "auto", "important");
    media.style.setProperty("top", "auto", "important");
    media.style.setProperty("margin", "0", "important");
    media.style.setProperty("background", "#071b2b", "important");
    

media.style.setProperty("position", "relative", "important");
media.style.setProperty("z-index", "1", "important");
media.style.setProperty("object-fit", "fill", "important");
media.style.setProperty("background", "transparent", "important");
    slide.appendChild(media);
    slider.appendChild(slide);
    slides.push(slide);
  });

  // Slider controls
  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "hero-marketing-arrow hero-marketing-prev";
  previous.textContent = "‹";
  previous.setAttribute("aria-label", "Previous slide");

  const next = document.createElement("button");
  next.type = "button";
  next.className = "hero-marketing-arrow hero-marketing-next";
  next.textContent = "›";
  next.setAttribute("aria-label", "Next slide");

  const dots = document.createElement("div");
  dots.className = "hero-marketing-dots";

  const dotButtons = slides.map((slide, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "hero-marketing-dot";
    dot.setAttribute("aria-label", "Go to slide " + (index + 1));
    dot.addEventListener("click", () => showSlide(index));

    dots.appendChild(dot);
    return dot;
  });

  slider.append(previous, next, dots);

  // SINGLE IMAGE SMART FIT SLIDER
function showSlide(index) {
  clearTimeout(autoSlideTimer);

  currentIndex = (index + slides.length) % slides.length;
  const activeMedia = slides[currentIndex].querySelector("img, video");

if (activeMedia && activeMedia.tagName === "IMG") {
  if (!activeMedia.getAttribute("src") && activeMedia.dataset.src) {
    activeMedia.src = activeMedia.dataset.src;
  }
}

if (activeMedia) {
  updateHeroRatio(activeMedia);
}
  slides.forEach((slide, i) => {
    const isActive = i === currentIndex;

    slide.classList.toggle("active", isActive);

    slide.style.setProperty("position", "absolute", "important");
    slide.style.setProperty("inset", "0", "important");
    slide.style.setProperty("top", "0", "important");
    slide.style.setProperty("left", "0", "important");
    slide.style.setProperty("right", "0", "important");
    slide.style.setProperty("width", "100%", "important");
    slide.style.setProperty("height", "100%", "important");
    slide.style.setProperty("padding", "0", "important");
    slide.style.setProperty("margin", "0", "important");
    slide.style.setProperty("overflow", "hidden", "important");
    slide.style.setProperty("display", isActive ? "flex" : "none", "important");
    slide.style.setProperty("align-items", "center", "important");
    slide.style.setProperty("justify-content", "center", "important");
    slide.style.setProperty("background", "transparent", "important");
    slide.style.setProperty("z-index", isActive ? "3" : "0", "important");

    const media = slide.querySelector("img, video");

    if (media) {
      media.style.setProperty("width", "100%", "important");
      media.style.setProperty("height", "100%", "important");
      media.style.setProperty("max-width", "none", "important");
      media.style.setProperty("max-height", "none", "important");
      media.style.setProperty("object-fit", "fill", "important");
      media.style.setProperty("object-position", "center center", "important");
      media.style.setProperty("position", "relative", "important");
      media.style.setProperty("z-index", "1", "important");
      media.style.setProperty("background", "transparent", "important");
    }

    const video = slide.querySelector("video");

    if (video) {
     if (isActive) {
      if (!video.src && video.dataset.src) {
      video.src = video.dataset.src;
      video.load();
     }

      video.play().catch(() => {});
     } else {
      video.pause();
     }
    }
  });

  dotButtons.forEach((dot, i) => {
    dot.classList.toggle("active", i === currentIndex);
  });

  const activeVideo = slides[currentIndex].querySelector("video");

  if (!activeVideo && slides.length > 1) {
    autoSlideTimer = setTimeout(nextSlide, 5000);
  }
}
  function setSlidePosition(slide, left, width, layer) {
    slide.style.setProperty("display", "flex", "important");
    slide.style.setProperty("left", left + "%", "important");
    slide.style.setProperty("right", "auto", "important");
    slide.style.setProperty("width", width + "%", "important");
    slide.style.setProperty("height", "100%", "important");
    slide.style.setProperty("z-index", String(layer), "important");
  }

  function totalSlides() {
    return slides.length;
  }

  function nextSlide() {
    showSlide(currentIndex + 1);
  }

  function previousSlide() {
    showSlide(currentIndex - 1);
  }

  previous.addEventListener("click", previousSlide);
  next.addEventListener("click", nextSlide);

  const heroVisibilityHandler = () => {
  if (document.hidden) {
    clearTimeout(autoSlideTimer);
    slides[currentIndex]?.querySelector("video")?.pause();
  } else {
    showSlide(currentIndex);
  }
};

document.addEventListener(
  "visibilitychange",
  heroVisibilityHandler
);

slider._heroCleanup = () => {
  clearTimeout(autoSlideTimer);

  document.removeEventListener(
    "visibilitychange",
    heroVisibilityHandler
  );
};

  showSlide(0);

  console.log("Three-image hero slider initialized:", slides.length);
}

/* =====================================
   CONVERT OLD RB PRODUCTS TO GALLERY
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
   CONVERT CUSTOMER PRODUCTS TO GALLERY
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
   PUBLIC DOMAIN MAPPING
===================================== */


async function resolveMarketingTenant() {
  const hostname = location.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const pathname = location.pathname.toLowerCase();

  marketingTenantId = "";
  marketingTenantUid = "";
  marketingWebsiteMode = "blocked";

  
  // ROSHANI POWER SERVICES - GitHub Pages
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
  // ROSHANI POWER SERVICES - CLOUDFLARE PAGES
  const isRoshaniCloudflareWebsite =
    hostname === "rb-tech-solution-electric.pages.dev";

  if (isRoshaniCloudflareWebsite) {
    marketingTenantId = "roshanipowerservices";
    marketingWebsiteMode = "customer";

    console.log("Marketing tenant: ROSHANI POWER SERVICES");
    console.log("Tenant ID:", marketingTenantId);

    return true;
  }
  // Existing legacy RB Tech Solution website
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

    console.log("Marketing tenant: ROSHANI POWER SERVICES");
    return true;
  }

  // ROSHANI POWER SERVICES - CUSTOM DOMAIN
  const isRoshaniCustomDomain =
    hostname === "roshanipowerservices.com";

  if (isRoshaniCustomDomain) {
    marketingTenantId = "roshanipowerservices";
    marketingWebsiteMode = "customer";

    console.log("Marketing tenant: ROSHANI POWER SERVICES");
    console.log("Tenant ID:", marketingTenantId);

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
       ROSHANI POWER SERVICES - WEBSITE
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

        // Old RB Tech products
        getDocs(
          query(
            collection(db, "products"),
            where("active", "==", true)
          )
        ),

        // RB customer products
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
        console.error(
          "RB marketing error:",
          results[0].reason
        );
      }

      if (results[1].status === "fulfilled") {
        oldProducts = results[1].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));

      } else {
        console.error(
          "RB old products error:",
          results[1].reason
        );
      }

      if (results[2].status === "fulfilled") {
        customerProducts = results[2].value.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));

      } else {
        console.error(
          "RB customer products error:",
          results[2].reason
        );
      }
    }

    /* =====================================
       INTELLO / OTHER CUSTOMER WEBSITE
       Only current customer ID
    ===================================== */

    else if (marketingWebsiteMode === "customer") {

  // Start both Firestore requests together
  const marketingPromise = getDocs(
    query(
      collection(db, MARKETING_COLLECTION),
      where("customerId", "==", marketingTenantId),
      where("active", "==", true)
    )
  );

  const customerProductsPromise = getDocs(
    query(
      collection(db, "customerProducts"),
      where("customerId", "==", marketingTenantId),
      where("active", "==", true)
    )
  );

  // STEP 1: Load Marketing Images first
  const marketingResult = await Promise.allSettled([
    marketingPromise
  ]);

  if (marketingResult[0].status === "fulfilled") {
    marketingItems = marketingResult[0].value.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));
  } else {
    console.error(
      "Customer marketing error:",
      marketingResult[0].reason
    );
  }

  // Show Marketing Images immediately
  renderHeroSlider(marketingItems);

  // STEP 2: Load Customer Products
  const productsResult = await Promise.allSettled([
    customerProductsPromise
  ]);

  if (productsResult[0].status === "fulfilled") {
    customerProducts = productsResult[0].value.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));
  } else {
    console.error(
      "Customer products error:",
      productsResult[0].reason
    );
  }

  // Never load RB old products on a customer website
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
  ...customerProductGallery,
  ...WEBSITE_SLIDER_IMAGES
];

    /* =====================================
       HOMEPAGE TOP SLIDER
    ===================================== */

    renderHeroSlider(allMarketingItems);

    /* =====================================
       RENDER ALL SECTIONS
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

    console.log(
      "Old product gallery:",
      oldProductGallery.length
    );

    console.log(
      "Customer product gallery:",
      customerProductGallery.length
    );

    const finalGallery = getUniqueGalleryItems(
      allMarketingItems.filter(item =>
        item.type === "gallery" &&
        item.active === true
      )
    );

    console.log(
      "Final unique Gallery photos:",
      finalGallery.length
    );

    console.log(
      "Hero media items:",
      allMarketingItems.filter(item =>
        item.active === true &&
        (
          item.type === "videos" ||
          (
            ["companyNews", "gallery", "printPress"].includes(item.type) &&
            Boolean(getImage(item))
          )
        )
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


const PROJECT_ID = "rb-tech-solution";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/datastore";

/* =========================================
   COMPANY CONFIGURATION
========================================= */

const COMPANIES = {
  intelloelectric: {
    name: "INTELLO ELECTRIC",
    logo: "https://intelloelectric.com/images/products/intello-logo.png",
    email: "ajayhasda623@gmail.com",
    phones: ["9663116089", "9353689775"]
  },

  roshanipowerservices: {
    name: "ROSHANI POWER SERVICES",
    logo: "/images/roshani-power-services-logo.png",
    email: "roshanipowerservice@gmail.com",
    phones: ["9606140897"]
  },

  customer1: {
    name: "RB TECH SOLUTION",
    logo: "/rb-tech-logo.svg",
    email: "ajayhasda623@gmail.com",
    phones: ["9663116089", "9353689775"]
  }
};

/* =========================================
   DOMAIN TO FIREBASE DOCUMENT MAPPING
========================================= */

const DOMAIN_MAP = {
  "intelloelectric.com": {
    customerId: "intelloelectric",
    websiteDocId: "intelloelectric.com"
  },

  "rb-tech-solution-electric.pages.dev": {
    customerId: "roshanipowerservices",
    websiteDocId: "roshanipowerservice"
  },

  "ajayhasdapadmob.github.io": {
    customerId: "customer1",
    websiteDocId: "ajayhasdapadmob.github.io"
  }
};

/* =========================================
   ROUTE HELPERS
========================================= */

function isAdminPath(path) {
  const allowed = [
    "/customer-admin",
    "/customer-admin.html",
    "/customer-dashboard",
    "/customer-dashboard.html",
    "/master-admin",
    "/master-admin.html",
    "/admin",
    "/admin.html",
    "/login",
    "/login.html"
  ];

  return allowed.includes(path);
}

function isAssetOrApi(path) {
  if (path.startsWith("/api/")) return true;

  return /\.(css|js|png|jpg|jpeg|webp|svg|ico|woff|woff2|ttf|eot|map)$/i.test(path);
}

/* =========================================
   BASE64 HELPERS
========================================= */


function base64UrlEncode(value) {
  const bytes = typeof value === "string"
    ? new TextEncoder().encode(value)
    : value;

  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function pemToBytes(pem) {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes.buffer;
}

/* =========================================
   FIREBASE ACCESS TOKEN
========================================= */

async function getAccessToken(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new Error("Firebase service account secret is missing.");
  }

  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now() / 1000);

  const header = base64UrlEncode(JSON.stringify({
    alg: "RS256",
    typ: "JWT"
  }));

  const claim = base64UrlEncode(JSON.stringify({
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600
  }));

  const unsignedToken = `${header}.${claim}`;

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(account.private_key),
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsignedToken)
  );

  const signatureBytes = new Uint8Array(signature);
  let binarySignature = "";

  for (const byte of signatureBytes) {
    binarySignature += String.fromCharCode(byte);
  }

  const jwt = `${unsignedToken}.${base64UrlEncode(binarySignature)}`;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    })
  });

  if (!response.ok) {
    throw new Error("Firebase authentication failed.");
  }

  const result = await response.json();

  if (!result.access_token) {
    throw new Error("Firebase access token unavailable.");
  }

  return result.access_token;
}

/* =========================================
   FIRESTORE DOCUMENT READER
========================================= */

async function getDocument(path, token) {
  const url =
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}` +
    `/databases/(default)/documents/${path}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new Error(`Firestore read failed: ${response.status}`);
  }

  return response.json();
}

/* =========================================
   FIRESTORE FIELD HELPERS
========================================= */

function getFields(document) {
  return document?.fields || {};
}

function getString(fields, key, fallback = "") {
  const value = fields[key];

  if (!value) return fallback;

  return value.stringValue ?? fallback;
}

function getBoolean(fields, key, fallback = false) {
  const value = fields[key];

  if (!value) return fallback;

  return value.booleanValue === true;
}

function getTimestamp(fields, key) {
  const value = fields[key];
  if (!value?.timestampValue) return null;

  const time = new Date(value.timestampValue).getTime();

  return Number.isFinite(time) ? time : null;
}

/* =========================================
   HTML HELPERS
========================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* =========================================
   COMPANY SPECIFIC EXPIRED PAGE
========================================= */

function blockedPage(customerId) {
  const company =
    COMPANIES[customerId] || COMPANIES.customer1;

  const phones = company.phones;

  const whatsapp = number =>
    `https://wa.me/91${number}?text=Hello%2C%20my%20website%20subscription%20has%20expired.%20Please%20help%20me%20renew.`;

  const phoneButtons = phones.map(number => `
    <a class="contact-btn call" href="tel:+91${number}">
      Call Now – ${number}
    </a>
    <a class="contact-btn whatsapp"
       href="${whatsapp(number)}"
       target="_blank"
       rel="noopener noreferrer">
      WhatsApp – ${number}
    </a>
  `).join("");

  const name = escapeHTML(company.name);
  const email = escapeHTML(company.email);
  const logo = escapeHTML(company.logo);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#071b2b">
<title>Subscription Expired | ${name}</title>
<style>
*{box-sizing:border-box}
body{
  margin:0;min-height:100vh;display:flex;align-items:center;
  justify-content:center;padding:20px;
  background:linear-gradient(135deg,#061522,#123d55);
  color:#fff;font-family:Arial,sans-serif
}
.card{
  width:100%;max-width:520px;padding:35px 25px;
  text-align:center;background:#ffffff12;
  border:1px solid #ffffff25;border-radius:20px;
  box-shadow:0 15px 50px #0005
}
.logo{max-width:190px;max-height:75px;object-fit:contain;margin-bottom:20px}
h1{font-size:27px;color:#ffbd45;margin-bottom:15px}
p{color:#d0dce5;line-height:1.7}
.notice{padding:16px;background:#ffffff12;border-radius:12px;margin:22px 0}
.contact-title{margin:20px 0}
.contact-btn{
  display:block;padding:15px;margin:12px 0;
  border-radius:10px;text-decoration:none;font-weight:bold
}
.call{background:#087fc0;color:#fff}
.whatsapp{background:#16a34a;color:#fff}
.email{background:#fff;color:#102638}
footer{
  margin-top:25px;padding-top:18px;
  border-top:1px solid #ffffff25;
  color:#b5c5d0;font-size:12px;line-height:1.8
}
</style>
</head>
<body>
<main class="card">
<img class="logo" src="${logo}" alt="${name}"
 onerror="this.style.display='none'">
<h1>Subscription Expired</h1>
<p>Your website subscription has expired. Please contact our administrator to renew your subscription and continue using the service.</p>
<div class="notice">
<strong>Website Temporarily Unavailable</strong>
<p>This website's subscription has expired. Please contact the administrator to renew the subscription.</p>
</div>
<h3 class="contact-title">Contact Administrator for Renewal</h3>
${phoneButtons}
<a class="contact-btn email"
 href="mailto:${email}?subject=Subscription%20Renewal%20Request">
Email for Renewal
</a>
<footer>
<strong>${name}</strong><br>
Email: ${email}<br>
© 2026 ${name}. All Rights Reserved.
</footer>
</main>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "no-store, no-cache, must-revalidate"
    }
  });
}

/* =========================================
   MAIN MIDDLEWARE
========================================= */

export async function onRequest(context) {
  const request = context.request;
  const url = new URL(request.url);
  const path = url.pathname;

  if (isAdminPath(path)) {
    return context.next();
  }

  if (isAssetOrApi(path)) {
    return context.next();
  }

  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  const mapping = DOMAIN_MAP[hostname];

  if (!mapping) {
    return context.next();
  }

  // GitHub Pages hostname is shared by many repositories.
  if (
    hostname === "ajayhasdapadmob.github.io" &&
    !path.startsWith("/RB-Tech-Solution-Electric-/")
  ) {
    return context.next();
  }

  try {
    const token = await getAccessToken(context.env);

    // Verify website configuration.
    const websiteDoc = await getDocument(
      `publicWebsites/${encodeURIComponent(mapping.websiteDocId)}`,
      token
    );

    if (!websiteDoc) {
      return new Response("Website mapping not found.", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=UTF-8",
          "Cache-Control": "no-store"
        }
      });
    }

    const websiteFields = getFields(websiteDoc);

    const mappedCustomerId = getString(
      websiteFields,
      "customerId"
    );

    const mappedDomain = getString(
      websiteFields,
      "domain"
    );

    if (
      mappedCustomerId !== mapping.customerId ||
      (mappedDomain && mappedDomain.toLowerCase() !== hostname) ||
      !getBoolean(websiteFields, "active", false) ||
      !getBoolean(websiteFields, "domainVerified", false)
    ) {
      return blockedPage(mapping.customerId);
    }

    // Read customer subscription.
    const customerDoc = await getDocument(
      `customers/${encodeURIComponent(mapping.customerId)}`,
      token
    );

    if (!customerDoc) {
      return blockedPage(mapping.customerId);
    }

    const customerFields = getFields(customerDoc);

    const status = getString(
      customerFields,
      "status"
    ).toLowerCase();

    const expiry = getTimestamp(
      customerFields,
      "subscriptionExpiry"
    );

    if (
      status !== "active" ||
      !expiry ||
      expiry <= Date.now()
    ) {
      return blockedPage(mapping.customerId);
    }

    return context.next();

  } catch (error) {
    console.error("Subscription middleware error:", error);

    return new Response(
      "Website verification is temporarily unavailable. Please try again later.",
      {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=UTF-8",
          "Cache-Control": "no-store"
        }
      }
    );
  }
}

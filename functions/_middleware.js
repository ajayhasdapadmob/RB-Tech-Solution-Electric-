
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
    logo: "https://raw.githubusercontent.com/ajayhasdapadmob/RB-Tech-Solution-Electric-/main/images/roshani-power-services-logo.png",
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
   DOMAIN MAPPING
========================================= */

const DOMAIN_MAP = {
  "intelloelectric.com": {
    customerId: "intelloelectric",
    websiteDocId: "intelloelectric.com"
  },

  "roshanipowerservices.com": {
    customerId: "roshanipowerservices",
    websiteDocId: "roshanipowerservice"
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
   ADMIN AND ASSET ROUTES
========================================= */

function isAdminPath(path) {
  const routes = [
    "/customer-admin",
    "/customer-admin.html",
    "/customer-dashboard",
    "/customer-dashboard.html",
    "/master-admin",
    "/master-admin.html",
    "/admin",
    "/admin.html",
    "/login",
    "/login.html",
    "/renewal",
    "/renewal.html",
    "/subscription",
    "/subscription.html"
  ];

  return routes.some(route =>
    path === route || path.startsWith(route + "/")
  );
}

function isAssetOrApi(path) {
  if (path.startsWith("/api/")) return true;

  return /\.(css|js|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|eot|map|pdf|mp4|webm)$/i.test(path);
}

/* =========================================
   BASE64 URL ENCODING
========================================= */

function base64UrlEncode(value) {
  const bytes = typeof value === "string"
    ? new TextEncoder().encode(value)
    : value;

  let binary = "";

  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/* =========================================
   PRIVATE KEY
========================================= */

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

  return bytes;
}

/* =========================================
   FIREBASE ACCESS TOKEN
========================================= */

async function getAccessToken(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new Error("Firebase service account secret missing.");
  }

  const account = JSON.parse(
    env.FIREBASE_SERVICE_ACCOUNT_JSON
  );

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const claim = {
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600
  };

  const unsigned =
    base64UrlEncode(JSON.stringify(header)) +
    "." +
    base64UrlEncode(JSON.stringify(claim));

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
    new TextEncoder().encode(unsigned)
  );

  const jwt =
    unsigned + "." +
    base64UrlEncode(new Uint8Array(signature));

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

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error("Firebase token authentication failed.");
  }

  return result.access_token;
}

/* =========================================
   FIRESTORE DOCUMENT
========================================= */

async function getDocument(documentPath, token) {
  const url =
    "https://firestore.googleapis.com/v1/projects/" +
    PROJECT_ID +
    "/databases/(default)/documents/" +
    documentPath;

  const response = await fetch(url, {
    headers: {
      Authorization: "Bearer " + token
    }
  });

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new Error("Firestore request failed: " + response.status);
  }

  return response.json();
}

/* =========================================
   FIRESTORE FIELD HELPERS
========================================= */

function getFields(document) {
  return document?.fields || {};
}

function getString(fields, name) {
  const field = fields[name];

  if (!field) return "";

  return String(
    field.stringValue ??
    field.integerValue ??
    field.doubleValue ??
    ""
  );
}

function getBoolean(fields, name) {
  return fields[name]?.booleanValue === true;
}

function getTimestamp(fields, name) {
  const field = fields[name];

  if (!field) return null;

  if (field.timestampValue) {
    const value = new Date(field.timestampValue).getTime();

    return Number.isFinite(value) ? value : null;
  }

  if (field.integerValue) {
    const value = Number(field.integerValue);

    return Number.isFinite(value) ? value : null;
  }

  return null;
}

/* =========================================
   HTML ESCAPING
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
   SUBSCRIPTION EXPIRED PAGE
========================================= */

function blockedPage(customerId) {
  const company = COMPANIES[customerId] || {
    name: "WEBSITE",
    logo: "",
    email: "",
    phones: []
  };

  const name = escapeHTML(company.name);
  const email = escapeHTML(company.email);
  const phoneText = company.phones
    .map(phone => "+91 " + escapeHTML(phone))
    .join(" / ");

  const logo = company.logo
    ? `<img class="logo" src="${escapeHTML(company.logo)}" alt="${name}">`
    : "";

  const phoneButtons = company.phones.map(phone => {
    const digits = phone.replace(/\D/g, "");
    const whatsappNumber = digits.length === 10
      ? "91" + digits
      : digits;

    const message = encodeURIComponent(
      "Hello, my website subscription has expired. Please help me renew."
    );

    return `
      <div class="contact-row">
        <a class="button call" href="tel:${digits}">
          📞 Call Now – ${escapeHTML(phone)}
        </a>

        <a class="button whatsapp"
           href="https://wa.me/${whatsappNumber}?text=${message}"
           target="_blank"
           rel="noopener">
          💬 WhatsApp – ${escapeHTML(phone)}
        </a>
      </div>
    `;
  }).join("");

  const emailButton = company.email
    ? `<a class="button email"
         href="mailto:${encodeURIComponent(company.email)}?subject=Subscription%20Renewal%20Request">
         ✉️ Email for Renewal
       </a>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex,nofollow">
<title>Subscription Expired | ${name}</title>

<style>
* { box-sizing: border-box; }

body {
  margin: 0;
  min-height: 100vh;
  padding: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: Arial, Helvetica, sans-serif;
  background: #f3f6f4;
  color: #202820;
}

.card {
  width: 100%;
  max-width: 540px;
  padding: 34px 25px;
  text-align: center;
  background: #fff;
  border-radius: 17px;
  box-shadow: 0 10px 40px rgba(0,0,0,.09);
}

.logo {
  max-width: 220px;
  max-height: 105px;
  object-fit: contain;
  margin-bottom: 20px;
}

.warning {
  font-size: 38px;
  margin: 8px 0 14px;
}

h1 {
  margin: 8px 0 17px;
  color: #c0392b;
  font-size: 28px;
}

h2 {
  margin: 20px 0 14px;
  font-size: 19px;
}

p {
  color: #5c675f;
  font-size: 15px;
  line-height: 1.7;
}

.notice {
  padding: 17px;
  margin: 22px 0;
  background: #fff5f2;
  border: 1px solid #f1d4cd;
  border-radius: 10px;
}

.contact-row {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 14px 0;
}

.button {
  display: block;
  width: 100%;
  padding: 14px 12px;
  border-radius: 8px;
  text-decoration: none;
  color: white;
  font-size: 14px;
  font-weight: bold;
}

.call { background: #1677d2; }
.whatsapp { background: #159447; }
.email { background: #424b53; margin-top: 12px; }

.footer {
  border-top: 1px solid #eee;
  margin-top: 26px;
  padding-top: 19px;
  color: #788078;
  font-size: 13px;
  line-height: 1.9;
  overflow-wrap: anywhere;
}

@media(max-width:420px) {
  .card { padding: 27px 17px; }
  h1 { font-size: 24px; }
}
</style>
</head>

<body>
<main class="card">

  ${logo}

  <div class="warning">⚠️</div>

  <h1>Subscription Expired</h1>

  <p>
    Your website subscription has expired.
    Please contact our administrator to renew your
    subscription and continue using the service.
  </p>

  <div class="notice">
    <strong>Website Temporarily Unavailable</strong>
    <p>
      This website's subscription has expired.
      Please contact the administrator to renew the subscription.
    </p>
  </div>

  <h2>Contact Administrator for Renewal</h2>

  ${phoneButtons}

  ${emailButton}

  <div class="footer">
    <strong>${name}</strong><br>
    Phone: ${phoneText}<br>
    Email: ${email}<br><br>
    © 2026 ${name}. All Rights Reserved.
  </div>

</main>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "Pragma": "no-cache",
      "X-Robots-Tag": "noindex, nofollow"
    }
  });
}

/* =========================================
   VERIFICATION ERROR PAGE
========================================= */

function verificationErrorPage() {
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Website Temporarily Unavailable</title>
</head>
<body style="font-family:Arial;text-align:center;padding:50px;background:#f4f6f5">
<h1>Website Temporarily Unavailable</h1>
<p>We cannot verify the website subscription right now. Please try again shortly.</p>
</body>
</html>`,
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Retry-After": "60"
      }
    }
  );
}

/* =========================================
   MAIN MIDDLEWARE
========================================= */

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname;

  // Admin and login routes remain accessible.
  if (isAdminPath(path) || isAssetOrApi(path)) {
    return context.next();
  }

  const hostname = url.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const mapping = DOMAIN_MAP[hostname];

  if (!mapping) {
    return context.next();
  }

  // GitHub shared hosting: only handle this customer path.
  if (
    hostname === "ajayhasdapadmob.github.io" &&
    !path.startsWith("/RB-Tech-Solution-Electric-/")
  ) {
    return context.next();
  }

  try {
    const token = await getAccessToken(context.env);

    // Verify public website registration.
    const websiteDocument = await getDocument(
      "publicWebsites/" + encodeURIComponent(mapping.websiteDocId),
      token
    );

    if (!websiteDocument) {
      return verificationErrorPage();
    }

    const websiteFields = getFields(websiteDocument);

    const mappedCustomerId = getString(
      websiteFields,
      "customerId"
    );

    const mappedDomain = getString(
      websiteFields,
      "domain"
    ).toLowerCase().replace(/^www\./, "");

    const websiteActive = getBoolean(
      websiteFields,
      "active"
    );

    const domainVerified = getBoolean(
      websiteFields,
      "domainVerified"
    );

    if (
      mappedCustomerId !== mapping.customerId ||
      (mappedDomain && mappedDomain !== hostname) ||
      !websiteActive ||
      !domainVerified
    ) {
      return blockedPage(mapping.customerId);
    }

    // Verify customer subscription.
    const customerDocument = await getDocument(
      "customers/" + encodeURIComponent(mapping.customerId),
      token
    );

    if (!customerDocument) {
      return blockedPage(mapping.customerId);
    }

    const customerFields = getFields(customerDocument);

    const status = getString(
      customerFields,
      "status"
    ).toLowerCase().trim();

    const expiry = getTimestamp(
      customerFields,
      "subscriptionExpiry"
    );

    if (
      status !== "active" ||
      expiry === null ||
      expiry <= Date.now()
    ) {
      return blockedPage(mapping.customerId);
    }

    // Active subscription: normal website.
    return context.next();

  } catch (error) {
    console.error(
      "Subscription middleware error:",
      error?.message || error
    );

    return verificationErrorPage();
  }
}

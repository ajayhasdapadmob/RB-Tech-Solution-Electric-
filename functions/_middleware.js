
const PROJECT_ID = "rb-tech-solution";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/datastore";

/* =========================================
   COMPANY DETAILS
========================================= */

const COMPANIES = {
  roshanipowerservices: {
    name: "ROSHANI POWER SERVICES",
    logo: "https://raw.githubusercontent.com/ajayhasdapadmob/RB-Tech-Solution-Electric-/main/images/roshani-power-services-logo.png",
    email: "roshanipowerservice@gmail.com",
    phones: ["9606140897"]
  },

  intelloelectric: {
    name: "INTELLO ELECTRIC",
    logo: "https://intelloelectric.com/images/products/intello-logo.png",
    email: "ajayhasda623@gmail.com",
    phones: ["9663116089", "9353689775"]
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
  "roshanipowerservices.com": {
    customerId: "roshanipowerservices",
    websiteDocId: "roshanipowerservice"
  },

  "rb-tech-solution-electric.pages.dev": {
    customerId: "roshanipowerservices",
    websiteDocId: "roshanipowerservice"
  },

  "intelloelectric.com": {
    customerId: "intelloelectric",
    websiteDocId: "intelloelectric.com"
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

  return allowed.some(
    route => path === route || path.startsWith(route + "/")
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
  const bytes =
    typeof value === "string"
      ? new TextEncoder().encode(value)
      : value instanceof Uint8Array
        ? value
        : new Uint8Array(value);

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
   PRIVATE KEY CONVERSION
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
    throw new Error("Firebase service account secret is missing.");
  }

  const serviceAccount = JSON.parse(
    env.FIREBASE_SERVICE_ACCOUNT_JSON
  );

  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error("Invalid Firebase service account credentials.");
  }

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const claim = {
    iss: serviceAccount.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600
  };

  const unsignedToken =
    base64UrlEncode(JSON.stringify(header)) +
    "." +
    base64UrlEncode(JSON.stringify(claim));

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(serviceAccount.private_key),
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

  const jwt =
    unsignedToken +
    "." +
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
    throw new Error(
      "Google access token error: " +
      (result.error_description || result.error || response.status)
    );
  }

  return result.access_token;
}

/* =========================================
   FIRESTORE DOCUMENT FETCH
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

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      "Firestore error " + response.status + ": " + errorText
    );
  }

  return await response.json();
}

/* =========================================
   FIRESTORE FIELD HELPERS
========================================= */

function getFields(document) {
  return document && document.fields
    ? document.fields
    : {};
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
  const field = fields[name];

  return field ? field.booleanValue === true : false;
}

function getTimestamp(fields, name) {
  const field = fields[name];

  if (!field) return null;

  if (field.timestampValue) {
    const date = new Date(field.timestampValue);
    return Number.isNaN(date.getTime()) ? null : date.getTime();
  }

  if (field.integerValue) {
    const value = Number(field.integerValue);
    return Number.isFinite(value) ? value : null;
  }

  return null;
}

/* =========================================
   EXPIRED SUBSCRIPTION PAGE
========================================= */

function blockedPage(customerId) {
  const company =
    COMPANIES[customerId] || {
      name: "WEBSITE",
      logo: "",
      email: "",
      phones: []
    };

  const phone = company.phones[0] || "";
  const whatsapp = phone
    ? "https://wa.me/" + phone.replace(/\D/g, "")
    : "";

  const callLink = phone
    ? "tel:" + phone.replace(/\D/g, "")
    : "";

  const logo = company.logo
    ? `<img src="${company.logo}" alt="${company.name}" class="logo">`
    : "";

  const phoneButton = phone
    ? `<a class="button call" href="${callLink}">Call Now</a>`
    : "";

  const whatsappButton = whatsapp
    ? `<a class="button whatsapp" href="${whatsapp}" target="_blank" rel="noopener">WhatsApp</a>`
    : "";

  const emailButton = company.email
    ? `<a class="email" href="mailto:${company.email}">${company.email}</a>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex,nofollow">
  <title>Subscription Expired | ${company.name}</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      min-height: 100vh;
      padding: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: Arial, Helvetica, sans-serif;
      background: #f3f6f4;
      color: #17221b;
    }

    .card {
      width: 100%;
      max-width: 480px;
      padding: 38px 26px;
      text-align: center;
      background: #ffffff;
      border-radius: 18px;
      box-shadow: 0 12px 45px rgba(0,0,0,0.09);
    }

    .logo {
      max-width: 190px;
      max-height: 100px;
      object-fit: contain;
      margin-bottom: 24px;
    }

    .icon {
      width: 66px;
      height: 66px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;
      border-radius: 50%;
      background: #fff0e8;
      color: #d35400;
      font-size: 34px;
      font-weight: bold;
    }

    h1 {
      margin: 0 0 12px;
      font-size: 26px;
      color: #c0392b;
    }

    h2 {
      margin: 0 0 16px;
      font-size: 17px;
      color: #26382d;
    }

    p {
      color: #657269;
      line-height: 1.7;
      font-size: 15px;
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      justify-content: center;
      margin-top: 26px;
    }

    .button {
      display: inline-block;
      padding: 13px 22px;
      border-radius: 8px;
      text-decoration: none;
      font-weight: bold;
      color: #ffffff;
    }

    .call {
      background: #1677d2;
    }

    .whatsapp {
      background: #159447;
    }

    .email {
      display: inline-block;
      margin-top: 22px;
      color: #1677d2;
      text-decoration: none;
      overflow-wrap: anywhere;
    }

    .footer {
      margin-top: 28px;
      padding-top: 18px;
      border-top: 1px solid #edf0ed;
      color: #879189;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <main class="card">
    ${logo}
    <div class="icon">!</div>
    <h1>Subscription Expired</h1>
    <h2>${company.name}</h2>
    <p>
      This website is temporarily unavailable because
      the subscription is expired or inactive.
    </p>
    <p>
      Please contact the website owner for renewal
      and activation.
    </p>
    <div class="buttons">
      ${phoneButton}
      ${whatsappButton}
    </div>
    ${emailButton}
    <div class="footer">
      Subscription status notice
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
   TEMPORARY VERIFICATION ERROR PAGE
========================================= */

function verificationErrorPage() {
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Website Temporarily Unavailable</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 20px;
      background: #f4f6f5;
      font-family: Arial, sans-serif;
      text-align: center;
    }
    main {
      max-width: 440px;
      padding: 32px;
      background: white;
      border-radius: 14px;
      box-shadow: 0 8px 30px rgba(0,0,0,.08);
    }
    h1 { color: #b83227; }
    p { color: #59645d; line-height: 1.6; }
  </style>
</head>
<body>
  <main>
    <h1>Website Temporarily Unavailable</h1>
    <p>
      We are unable to verify the website subscription right now.
      Please try again shortly.
    </p>
  </main>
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
   MAIN CLOUDFLARE PAGES MIDDLEWARE
========================================= */

export async function onRequest(context) {
  const request = context.request;
  const url = new URL(request.url);
  const path = url.pathname;

  // Allow admin, login, renewal and API routes.
  if (isAdminPath(path) || isAssetOrApi(path)) {
    return context.next();
  }

  // Normalize www domain.
  const hostname = url.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  // Find the customer mapped to this domain.
  const mapping = DOMAIN_MAP[hostname];

  // Unknown domains are not subscription-controlled here.
  if (!mapping) {
    return context.next();
  }

  try {
    // Create Firebase access token.
    const token = await getAccessToken(context.env);

    // Verify public website document.
    const websitePath =
      "publicWebsites/" +
      encodeURIComponent(mapping.websiteDocId);

    const websiteDocument = await getDocument(
      websitePath,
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
    ).toLowerCase();

    const websiteActive =
      getBoolean(websiteFields, "active");

    const domainVerified =
      getBoolean(websiteFields, "domainVerified");

    // Confirm website belongs to the expected customer.
    if (
      mappedCustomerId !== mapping.customerId ||
      (mappedDomain && mappedDomain.replace(/^www\./, "") !== hostname) ||
      !websiteActive ||
      !domainVerified
    ) {
      return blockedPage(mapping.customerId);
    }

    // Read the actual customer subscription document.
    const customerPath =
      "customers/" +
      encodeURIComponent(mapping.customerId);

    const customerDocument = await getDocument(
      customerPath,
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

    // Block if status is not active or expiry is missing/past.
    if (
      status !== "active" ||
      expiry === null ||
      expiry <= Date.now()
    ) {
      return blockedPage(mapping.customerId);
    }

    // Subscription is active. Show the normal website.
    return context.next();

  } catch (error) {
    // Do not silently allow the website if verification fails.
    console.error(
      "Subscription middleware error:",
      error && error.message
    );

    return verificationErrorPage();
  }
}

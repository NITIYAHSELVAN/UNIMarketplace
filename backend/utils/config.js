// Deployment settings read from config/.env (see README "Deploying to a VM").

// Comma-separated list of site addresses allowed to call the API (CORS).
// The first one is used to build links in activation emails.
const clientUrls = () =>
  (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const clientUrl = () => clientUrls()[0];

// Login cookies. Browsers only keep "secure" cookies over HTTPS (localhost is
// exempt), so set COOKIE_SECURE=false only while testing a VM over plain HTTP.
const cookieOptions = (extra = {}) => {
  const secure = process.env.COOKIE_SECURE !== "false";
  return {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    ...extra,
  };
};

module.exports = { clientUrls, clientUrl, cookieOptions };

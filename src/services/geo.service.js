const https = require("https");

const GEO_TIMEOUT_MS = Number(
  process.env.GEO_TIMEOUT_MS || 2500
);

function requestJson(url, timeout = GEO_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const request = https.get(
      url,
      {
        headers: {
          "User-Agent": "FlyRank-Capstone/1.0",
          Accept: "application/json",
        },
        timeout,
      },
      (response) => {
        let body = "";

        response.on("data", (chunk) => {
          body += chunk;
        });

        response.on("end", () => {
          if (
            response.statusCode < 200 ||
            response.statusCode >= 300
          ) {
            return reject(
              new Error(
                `Geo provider returned status ${response.statusCode}`
              )
            );
          }

          try {
            const data = JSON.parse(body);
            resolve(data);
          } catch {
            reject(
              new Error("Invalid JSON response from geo provider")
            );
          }
        });
      }
    );

    request.on("timeout", () => {
      request.destroy(
        new Error("Geo provider request timed out")
      );
    });

    request.on("error", reject);
  });
}

async function providerA(ip) {
  const data = await requestJson(
    `https://ipwho.is/${encodeURIComponent(ip)}`,
    GEO_TIMEOUT_MS
  );

  if (!data || !data.success) {
    throw new Error("Provider A failed");
  }

  return {
    country: data.country || null,
    city: data.city || null,
  };
}

async function providerB(ip) {
  const data = await requestJson(
    `https://ipapi.co/${encodeURIComponent(ip)}/json/`,
    GEO_TIMEOUT_MS
  );

  if (!data || data.error) {
    throw new Error("Provider B failed");
  }

  return {
    country: data.country_name || null,
    city: data.city || null,
  };
}

function isLocalhostIp(ip) {
  if (!ip) return true;

  const normalized = String(ip).trim();

  return (
    normalized === "::1" ||
    normalized === "127.0.0.1" ||
    normalized === "::ffff:127.0.0.1" ||
    normalized.startsWith("127.") ||
    normalized.startsWith("::ffff:127.")
  );
}

async function getGeoLocation(ip) {
  if (!ip || isLocalhostIp(ip)) {
    return {
      country: null,
      city: null,
    };
  }

  try {
    return await providerA(ip);
  } catch (error) {
    console.warn(
      "[Geo] Provider A failed:",
      error.message
    );
  }

  try {
    return await providerB(ip);
  } catch (error) {
    console.warn(
      "[Geo] Provider B failed:",
      error.message
    );
  }

  return {
    country: null,
    city: null,
  };
}

module.exports = {
  getGeoLocation,
};
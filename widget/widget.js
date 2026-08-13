(function () {
  "use strict";

  const currentScript = document.currentScript || document.querySelector("script[src*='widget.js']");

  if (!currentScript) {
    console.error("[FlyRank] Unable to detect widget entry script.");
    return;
  }

  const entryUrl = new URL(currentScript.src, window.location.href);
  const widgetId = entryUrl.searchParams.get("id");

  if (!widgetId) {
    console.error("[FlyRank] Missing widget public id.");
    return;
  }

  const versionedUrl = new URL(entryUrl.href);
  versionedUrl.pathname = versionedUrl.pathname.replace(/\/widget\.js$/, "/widget.v1.js");

  const script = document.createElement("script");
  script.src = versionedUrl.toString();
  script.async = true;
  script.setAttribute("data-widget-id", widgetId);
  script.setAttribute("data-base-url", entryUrl.origin || window.location.origin || "http://localhost:3000");

  const target = document.head || document.body || document.documentElement;
  if (target) {
    target.appendChild(script);
  }
})();
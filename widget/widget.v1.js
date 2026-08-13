(function () {
  "use strict";

  const widgetEntryPoint = "widget.js";
  const scriptTag = document.currentScript || document.querySelector("script[src*='widget.v1.js']");

  if (!scriptTag) {
    console.error("[FlyRank] Widget script could not be located.");
    return;
  }

  const url = new URL(scriptTag.src);
  const widgetId = url.searchParams.get("id") || scriptTag.getAttribute("data-widget-id");

  if (!widgetId) {
    console.error("[FlyRank] Missing widget public id.");
    return;
  }

  const API_BASE_URL = (function resolveBaseUrl() {
    const value = scriptTag.getAttribute("data-base-url") || "http://localhost:3000";
    return value.replace(/\/$/, "");
  })();

  async function loadWidget() {
    try {
      const configResponse = await fetch(`${API_BASE_URL}/api/public/widgets/${encodeURIComponent(widgetId)}/config`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (!configResponse.ok) {
        throw new Error(`Widget config failed with status ${configResponse.status}`);
      }

      const configResult = await configResponse.json();

      if (!configResult || !configResult.success || !configResult.data) {
        throw new Error("Invalid widget config response");
      }

      renderWidget(configResult.data);
    } catch (error) {
      console.error("[FlyRank] Failed to load widget configuration:", error);
    }
  }

  function renderWidget(config) {
    const container = document.createElement("div");
    container.id = `flyrank-widget-${config.publicId}`;
    container.style.position = "fixed";
    container.style.right = "20px";
    container.style.bottom = "20px";
    container.style.width = "360px";
    container.style.maxWidth = "calc(100vw - 40px)";
    container.style.background = "#fff";
    container.style.border = "1px solid #d9d9d9";
    container.style.borderRadius = "12px";
    container.style.boxShadow = "0 12px 28px rgba(0,0,0,0.18)";
    container.style.padding = "20px";
    container.style.zIndex = "2147483647";
    container.style.fontFamily = "Arial, Helvetica, sans-serif";
    container.style.boxSizing = "border-box";

    const title = document.createElement("h3");
    title.textContent = config.title || "Contact";
    title.style.margin = "0 0 8px";
    title.style.color = "#111827";
    container.appendChild(title);

    if (config.description) {
      const description = document.createElement("p");
      description.textContent = config.description;
      description.style.margin = "0 0 12px";
      description.style.color = "#4b5563";
      description.style.lineHeight = "1.5";
      container.appendChild(description);
    }

    const form = document.createElement("form");
    form.style.display = "grid";
    form.style.gap = "10px";

    const fields = Array.isArray(config.fields) ? config.fields : [];

    fields.forEach((field) => {
      const fieldWrapper = document.createElement("div");
      fieldWrapper.style.display = "grid";
      fieldWrapper.style.gap = "6px";

      const label = document.createElement("label");
      label.textContent = `${field.label || field.name}${field.required ? " *" : ""}`;
      label.style.fontSize = "13px";
      label.style.fontWeight = "600";
      label.style.color = "#374151";
      fieldWrapper.appendChild(label);

      let input;
      if (field.type === "textarea") {
        input = document.createElement("textarea");
        input.rows = 4;
      } else if (field.type === "select") {
        input = document.createElement("select");
        if (Array.isArray(field.options)) {
          field.options.forEach((option) => {
            const optionNode = document.createElement("option");
            optionNode.value = option;
            optionNode.textContent = option;
            input.appendChild(optionNode);
          });
        }
      } else {
        input = document.createElement("input");
        input.type = field.type || "text";
      }

      input.name = field.name;
      input.required = Boolean(field.required);
      input.style.width = "100%";
      input.style.boxSizing = "border-box";
      input.style.padding = "9px 10px";
      input.style.border = "1px solid #d1d5db";
      input.style.borderRadius = "8px";
      input.style.fontSize = "14px";
      fieldWrapper.appendChild(input);
      form.appendChild(fieldWrapper);
    });

    // Honeypot: real users never see or fill this field.
    const honeypot = document.createElement("input");
    honeypot.type = "text";
    honeypot.name = "website";
    honeypot.tabIndex = -1;
    honeypot.autocomplete = "off";
    honeypot.setAttribute("aria-hidden", "true");
    honeypot.style.position = "absolute";
    honeypot.style.left = "-10000px";
    honeypot.style.width = "1px";
    honeypot.style.height = "1px";
    honeypot.style.opacity = "0";
    form.appendChild(honeypot);

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = config.buttonText || "Send";
    submitButton.style.cursor = "pointer";
    submitButton.style.padding = "10px 14px";
    submitButton.style.border = "none";
    submitButton.style.borderRadius = "8px";
    submitButton.style.background = "#111827";
    submitButton.style.color = "#fff";
    submitButton.style.fontWeight = "600";
    form.appendChild(submitButton);

    const status = document.createElement("div");
    status.style.marginTop = "10px";
    status.style.fontSize = "13px";
    status.style.color = "#374151";
    form.appendChild(status);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submitButton.disabled = true;
      status.textContent = "Sending...";

      const payload = { widgetId: config.publicId, data: {} };
      const formData = new FormData(form);
      formData.forEach((value, key) => {
        payload.data[key] = value;
      });

      try {
        const response = await fetch(`${API_BASE_URL}/api/public/submissions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
        });

        const result = await response.json();

        if (!response.ok || !result || !result.success) {
          throw new Error(result && result.message ? result.message : "Submission failed");
        }

        status.textContent = "Submitted successfully.";
        status.style.color = "#15803d";
        form.reset();
      } catch (error) {
        status.textContent = error.message || "Something went wrong.";
        status.style.color = "#b91c1c";
      } finally {
        submitButton.disabled = false;
      }
    });

    container.appendChild(form);
    document.body.appendChild(container);
  }

  loadWidget();
})();

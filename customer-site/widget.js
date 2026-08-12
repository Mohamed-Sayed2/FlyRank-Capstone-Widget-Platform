(function () {
  "use strict";

  console.log("[FlyRank] Widget script loaded.");

  const script = document.currentScript;

  if (!script) {
    console.error("[FlyRank] Unable to detect widget script.");
    return;
  }

  const widgetId = script.getAttribute("data-widget-id");

  if (!widgetId) {
    console.error("[FlyRank] Missing data-widget-id.");
    return;
  }

  console.log("[FlyRank] Widget ID:", widgetId);

  const API_BASE_URL = "http://localhost:3000";

  async function loadWidget() {
    const configUrl =
      `${API_BASE_URL}/api/public/widgets/${widgetId}/config`;

    console.log("[FlyRank] Loading config:", configUrl);

    try {
      const response = await fetch(configUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      console.log(
        "[FlyRank] Config response:",
        response.status
      );

      if (!response.ok) {
        throw new Error(
          `Widget config failed: ${response.status}`
        );
      }

      const result = await response.json();

      console.log("[FlyRank] Config:", result);

      if (!result.success || !result.data) {
        throw new Error("Invalid widget configuration.");
      }

      renderWidget(result.data);
    } catch (error) {
      console.error(
        "[FlyRank] Failed to load widget:",
        error
      );
    }
  }

  function renderWidget(config) {
    console.log("[FlyRank] Rendering widget...");

    const container = document.createElement("div");

    container.id =
      `flyrank-widget-${config.publicId}`;

    container.style.position = "fixed";
    container.style.bottom = "20px";
    container.style.right = "20px";
    container.style.width = "360px";
    container.style.maxWidth = "calc(100vw - 40px)";
    container.style.background = "#ffffff";
    container.style.border = "1px solid #ddd";
    container.style.borderRadius = "12px";
    container.style.padding = "20px";
    container.style.boxShadow =
      "0 10px 30px rgba(0,0,0,0.15)";
    container.style.fontFamily =
      "Arial, Helvetica, sans-serif";
    container.style.zIndex = "999999";
    container.style.boxSizing = "border-box";

    const title = document.createElement("h3");

    title.textContent = config.title;

    title.style.marginTop = "0";
    title.style.marginBottom = "10px";

    container.appendChild(title);

    if (config.description) {
      const description =
        document.createElement("p");

      description.textContent =
        config.description;

      description.style.color = "#666";
      description.style.marginTop = "0";

      container.appendChild(description);
    }

    const form = document.createElement("form");

    config.fields.forEach((field) => {
      const wrapper =
        document.createElement("div");

      wrapper.style.marginBottom = "12px";

      const label =
        document.createElement("label");

      label.textContent =
        field.label +
        (field.required ? " *" : "");

      label.style.display = "block";
      label.style.marginBottom = "5px";
      label.style.fontWeight = "600";

      wrapper.appendChild(label);

      let input;

      if (field.type === "textarea") {
        input =
          document.createElement("textarea");

        input.rows = 4;
      } else {
        input =
          document.createElement("input");

        input.type =
          field.type || "text";
      }

      input.name = field.name;
      input.required =
        Boolean(field.required);

      input.style.width = "100%";
      input.style.boxSizing = "border-box";
      input.style.padding = "9px";
      input.style.border =
        "1px solid #ccc";
      input.style.borderRadius = "6px";

      wrapper.appendChild(input);

      form.appendChild(wrapper);
    });

    const submitButton =
      document.createElement("button");

    submitButton.type = "submit";

    submitButton.textContent =
      config.buttonText ||
      "Submit";

    submitButton.style.width = "100%";
    submitButton.style.padding = "10px";
    submitButton.style.border = "none";
    submitButton.style.borderRadius = "6px";
    submitButton.style.cursor = "pointer";
    submitButton.style.background = "#111827";
    submitButton.style.color = "#ffffff";

    form.appendChild(submitButton);

    const message =
      document.createElement("div");

    message.style.marginTop = "10px";

    form.addEventListener(
      "submit",
      async (event) => {
        event.preventDefault();

        console.log(
          "[FlyRank] Form submitted."
        );

        submitButton.disabled = true;

        message.textContent = "Sending...";

        const data = {};

        config.fields.forEach((field) => {
          const input =
            form.elements[field.name];

          if (input) {
            data[field.name] =
              input.value;
          }
        });

        console.log(
          "[FlyRank] Submission data:",
          data
        );

        try {
          const response =
            await fetch(
              `${API_BASE_URL}/api/public/submissions`,
              {
                method: "POST",

                headers: {
                  "Content-Type":
                    "application/json",
                  Accept:
                    "application/json",
                },

                body: JSON.stringify({
                  widgetId:
                    config.publicId,
                  data,
                }),
              }
            );

          console.log(
            "[FlyRank] Submission response:",
            response.status
          );

          const result =
            await response.json();

          console.log(
            "[FlyRank] Submission result:",
            result
          );

          if (
            !response.ok ||
            !result.success
          ) {
            throw new Error(
              result.message ||
              "Submission failed."
            );
          }

          message.textContent =
            "Your message has been submitted successfully.";

          message.style.color =
            "green";

          form.reset();
        } catch (error) {
          console.error(
            "[FlyRank] Submission failed:",
            error
          );

          message.textContent =
            "Something went wrong. Please try again.";

          message.style.color =
            "red";
        } finally {
          submitButton.disabled =
            false;
        }
      }
    );

    form.appendChild(message);

    container.appendChild(form);

    document.body.appendChild(container);

    console.log(
      "[FlyRank] Widget rendered successfully."
    );
  }

  loadWidget();
})();
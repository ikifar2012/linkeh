// Scalar uses the same transport for the document and interactive requests.
(() => {
  const send = window.fetch.bind(window);
  const sendAgentRequest = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (
      url.origin !== location.origin ||
      !/^\/api\/agent\/(?:openapi\.json|[a-z_]+)$/.test(url.pathname) ||
      !["GET", "POST"].includes(request.method)
    )
      throw new Error("Only Linkeh agent API requests are allowed.");
    if (request.method === "POST") {
      const operation = url.pathname.split("/").pop().replaceAll("_", " ");
      if (
        !window.confirm(
          "Run “" +
            operation +
            "” on your live Linkeh account?\n\nReview the request first. Changes can publish pending edits or permanently remove data.",
        )
      )
        return Response.json({ error: "Cancelled. No request was sent." }, { status: 409 });
    }
    return send(request, { credentials: "omit", redirect: "error" });
  };
  window.addEventListener(
    "DOMContentLoaded",
    () => {
      window.Scalar.createApiReference("#reference", {
        url: "/api/agent/openapi.json",
        theme: "default",
        layout: "modern",
        withDefaultFonts: false,
        telemetry: false,
        persistAuth: false,
        agent: { disabled: true },
        hideClientButton: true,
        showDeveloperTools: "never",
        showToolbar: "never",
        defaultHttpClient: { targetKey: "js", clientKey: "fetch" },
        customFetch: sendAgentRequest,
        customCss:
          ".scalar-api-reference { --scalar-font: system-ui, sans-serif; --scalar-font-code: ui-monospace, monospace; } .light-mode { --scalar-color-accent: #4354bb; } .dark-mode { --scalar-color-accent: #b4baff; }",
      });
    },
    { once: true },
  );
})();

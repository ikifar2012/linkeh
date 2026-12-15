/* global SwaggerUIBundle */
SwaggerUIBundle({
  dom_id: "#swagger-ui",
  url: "/api/agent/openapi.json",
  deepLinking: true,
  filter: true,
  docExpansion: "list",
  defaultModelsExpandDepth: -1,
  persistAuthorization: false,
  validatorUrl: null,
  queryConfigEnabled: false,
  requestInterceptor(request) {
    const url = new URL(request.url, window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/agent/")) {
      throw new Error("Only Linkeh agent API requests are allowed.");
    }
    request.credentials = "omit";
    request.redirect = "error";
    return request;
  },
});

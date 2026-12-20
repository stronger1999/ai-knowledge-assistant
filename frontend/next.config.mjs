const api = process.env.API_URL || "http://127.0.0.1:8000";
export default process.env.SARIO_EXPORT === "1"
  ? { output: "export" }
  : {
      experimental: { proxyTimeout: 240000, proxyClientMaxBodySize: "12mb" },
      async rewrites() {
        return [{ source: "/api/:path*", destination: api + "/:path*" }];
      },
    };

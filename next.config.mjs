export default (phase) => ({
  ...(phase === "phase-development-server"
    ? {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: "http://127.0.0.1:3211/api/:path*",
            },
          ];
        },
      }
    : { output: "export" }),
  devIndicators: false,
  images: { unoptimized: true },
  experimental: { cpus: 2 },
});

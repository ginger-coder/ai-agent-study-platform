/** @type {import("next").NextConfig} */
const nextConfig = {
  transpilePackages: ["@agent-lab/shared"],
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
};

export default nextConfig;

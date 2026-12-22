/** @type {import('next').NextConfig} */
export default {
  output: "export",
  basePath: process.env.BASE_PATH || "",
  transpilePackages: ["@graphsmart/math-engine", "@graphsmart/physics-engine", "@graphsmart/data-engine"],
};

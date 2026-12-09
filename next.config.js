// Mirrors isEditorAvailable in lib/editor.ts: the content editor exists in dev,
// or anywhere GitHub mode is switched on. Otherwise /keystatic goes home.
const editorAvailable =
  process.env.NEXT_PUBLIC_KEYSTATIC_STORAGE === 'github' ||
  process.env.NODE_ENV === 'development'

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return editorAvailable
      ? []
      : [
          { source: '/keystatic/:path*', destination: '/', permanent: false },
          { source: '/keystatic-import/:path*', destination: '/', permanent: false },
          { source: '/keystatic-editors', destination: '/', permanent: false },
          { source: '/keystatic-bulk/:path*', destination: '/', permanent: false },
        ]
  },
  images: {
    // Optimize image formats
    formats: ['image/avif', 'image/webp'],
    // Reduce image sizes
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },
  // Enable compression
  compress: true,
  // Optimize production builds
  productionBrowserSourceMaps: false,
  // Enable experimental optimizations
  experimental: {
    // Optimize package imports to reduce bundle size
    optimizePackageImports: ['framer-motion', 'gsap'],
  },
}

module.exports = nextConfig

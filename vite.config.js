import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const privateFiles = () => {
  const protect = (server) => {
    server.middlewares.use((req, res, next) => {
      let pathname = ''
      try {
        pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      } catch {}
      if (
        /(^|\/)(?:\.env(?:\.|$)|\.dev\.vars(?:\.|$)|\.local(?:\/|$)|\.wrangler(?:\/|$))/i.test(
          pathname,
        )
      ) {
        res.statusCode = 403
        res.end('Private configuration is not served.')
        return
      }
      next()
    })
  }
  return {
    name: 'private-configuration',
    configureServer: protect,
    configurePreviewServer: protect,
  }
}

// The Korean typeface needs a readable minimum for the compact desktop labels.
// Keep every existing size/cascade; the variable is enabled only under lang=ko.
const readableKoreanType = {
  postcssPlugin: 'experloom-readable-korean-type',
  Declaration(declaration) {
    if (declaration.source?.input?.file?.includes('node_modules')) return
    if (declaration.value.includes('--experloom-type-floor')) return
    if (
      declaration.prop === 'font-size' &&
      /^(?:[\d.]|calc\(|clamp\(|min\(|max\(|var\()/.test(declaration.value)
    ) {
      declaration.value = `max(var(--experloom-type-floor, 0px), ${declaration.value})`
    } else if (declaration.prop === 'font') {
      const size = declaration.value.match(/(?:^|\s)(\d+(?:\.\d+)?(?:px|rem|em))(?=\/|\s)/)?.[1]
      if (size)
        declaration.cloneAfter({
          prop: 'font-size',
          value: `max(var(--experloom-type-floor, 0px), ${size})`,
        })
    }
  },
}

export default defineConfig({
  plugins: [react(), privateFiles()],
  css: { postcss: { plugins: [readableKoreanType] } },
  server: {
    port: 5177,
    strictPort: true,
    host: '127.0.0.1',
    proxy: { '/api': 'http://127.0.0.1:8788' },
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.local/**',
        '**/.dev.vars*',
        '**/.wrangler/**',
      ],
    },
  },
  preview: {
    port: 4177,
    strictPort: true,
    host: '127.0.0.1',
    proxy: { '/api': 'http://127.0.0.1:8788' },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Let dynamic wallet imports stay lazy, including the MetaMask SDK.
  },
})

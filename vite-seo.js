import { SITE_URL, PUBLIC_PATHS } from './src/config/site.js'
import { FOUNDER } from './src/config/founder.js'

export function siteMetadata() {
  const sameAs = ['instagram', 'linkedin', 'github', 'facebook'].map(key => FOUNDER[key]).filter(url => /^https:\/\//i.test(url || ''))
  const structured = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'VolunteerHub', url: SITE_URL, founder: { '@type': 'Person', name: FOUNDER.name }, sameAs }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${PUBLIC_PATHS.map(path => `<url><loc>${SITE_URL}${path}</loc></url>`).join('')}</urlset>`
  return {
    name: 'volunteerhub-metadata',
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: SITE_URL }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:url', content: SITE_URL }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image', content: `${SITE_URL}/og-image.png` }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:image', content: `${SITE_URL}/og-image.png` }, injectTo: 'head' },
        { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(structured).replace(/</g, '\\u003c'), injectTo: 'head' },
      ]
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap }) },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/sitemap.xml') return next()
        res.setHeader('Content-Type', 'application/xml')
        res.end(sitemap)
      })
    },
  }
}

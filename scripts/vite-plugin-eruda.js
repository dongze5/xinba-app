
export default function vitePluginEruda(options = {}) {
  const { open = true, erudaOptions = {}, erudaUrl = 'https://cdn.jsdelivr.net/npm/eruda' } = options

  return {
    name: 'vite-plugin-eruda',

    transformIndexHtml(html) {
      const tags = [
        {
          tag: 'script',
          attrs: {
            src: erudaUrl,
          },
          injectTo: 'head',
        },
        {
          tag: 'script',
          children: `eruda.init(${JSON.stringify(erudaOptions)});`,
          injectTo: 'head',
        },
      ]

      if (!open) {
        return html
      }
      return { html, tags }
    },
  }
}

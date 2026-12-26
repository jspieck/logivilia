// Bundles the site's own puzzle boards (nonogram, linelog, logical) into one
// script and one style sheet for the playable story pages, which are single
// HTML files without a server (docs/story-mode/<case>/spielbar/build.mjs).
// The boards are the real components, so the story always plays like the site.
//
//   const { js, css } = await bundleBoards()
//   page: LogiviliaBoards.mount(element, { id, type, name, ... }) -> unmount()

import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

const at = path => fileURLToPath(new URL(path, import.meta.url))

// Everything global (Bulma, app.css) is limited to the board's own box, so it
// cannot restyle the story page around it. Rules for the whole page are dropped.
const SCOPE = '.lv-board'
const PAGE_ONLY = /^(html|body|:root)\b|^\[data-theme=/
const scopeStyles = {
  postcssPlugin: 'story-board-scope',
  Rule (rule) {
    if (rule.scoped || rule.parent.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return
    rule.scoped = true
    const selectors = rule.selectors.filter(s => !PAGE_ONLY.test(s))
    if (!selectors.length) { rule.remove(); return }
    rule.selectors = selectors.map(s => (s.startsWith(SCOPE) ? s : `${SCOPE} ${s}`))
  }
}

// What the boards normally get from the running site, answered by ./site.js.
const SITE = ['@/i18n', '@/services/PuzzleService', '@/services/UserService', '@/store/store', '@/settings/account', '@/settings/theme', '@/tutorials/index.js']
const siteFile = at('./site.js').replaceAll('\\', '/')
const siteAliases = [
  ...SITE.map(name => ({ find: new RegExp(`^${name}$`), replacement: siteFile })),
  { find: '@shared', replacement: at('../../../shared') },
  { find: '@', replacement: at('..') }
]
// Two modules the components import by a relative name: the tutorials, and the
// category colours (the stories have their own, to go with paper).
const relativeStandIns = {
  name: 'story-relative-stand-ins',
  enforce: 'pre',
  resolveId (source, importer = '') {
    if (source === './index.js' && /tutorials[\\/]TutorialText\.vue/.test(importer)) return siteFile
    if (source === './categoryColors' && /puzzles[\\/]logical[\\/]/.test(importer)) return at('./categoryColors.js').replaceAll('\\', '/')
  }
}

export async function bundleBoards () {
  const result = await build({
    configFile: false,
    root: at('../..'),
    publicDir: false,
    logLevel: 'error',
    plugins: [relativeStandIns, vue({ template: { compilerOptions: { isCustomElement: tag => tag.startsWith('ion-') } } })],
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: true,
      __VUE_PROD_DEVTOOLS__: false,
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
      __VUE_I18N_FULL_INSTALL__: true,
      __VUE_I18N_LEGACY_API__: false,
      __INTLIFY_PROD_DEVTOOLS__: false
    },
    resolve: { alias: siteAliases },
    css: {
      postcss: { plugins: [scopeStyles] },
      preprocessorOptions: { scss: { quietDeps: true, silenceDeprecations: ['import', 'legacy-js-api', 'global-builtin'] } }
    },
    build: {
      write: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      cssCodeSplit: false,
      lib: { entry: at('./main.js'), name: 'LogiviliaBoards', formats: ['iife'], fileName: 'boards' }
    }
  })
  const files = [result].flat().flatMap(r => r.output)
  return {
    // Inside an HTML page, "</script" would end the script.
    js: files.find(f => f.type === 'chunk').code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--'),
    css: files.filter(f => f.fileName.endsWith('.css')).map(f => f.source).join('\n')
  }
}

// The Splash screen (DEV-495): the "MyVGC" name on its own while the app opens. Its markup and CSS
// are written into the generated index.html by a Nitro `render:html` plugin (runtime/splash.ts),
// so it shows before any JavaScript, and the service worker's cached index.html shows it offline
// too. app/plugins/splash.client.ts removes it once the first page is ready.
//
// It is registered from a Nuxt module because Nuxt's `app.head` cannot add a child of <body> and
// nothing may go in Nuxt's `server/` folder.
import { addServerPlugin, createResolver, defineNuxtModule } from 'nuxt/kit'

export default defineNuxtModule({
  meta: { name: 'splash' },
  setup() {
    addServerPlugin(createResolver(import.meta.url).resolve('./runtime/splash'))
  },
})

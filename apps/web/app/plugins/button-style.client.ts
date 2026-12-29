// Preview switch for the button styles in main.css: `?button-style=unslanted`, `flat` or
// `slanted` (today's look). The choice lasts for the browser tab.
const STYLES = ['slanted', 'unslanted', 'flat']
const KEY = 'myvgc:button-style'

export default defineNuxtPlugin(() => {
  const asked = new URLSearchParams(window.location.search).get('button-style')
  if (asked && STYLES.includes(asked)) sessionStorage.setItem(KEY, asked)
  const style = sessionStorage.getItem(KEY)
  if (style) document.documentElement.dataset.buttonStyle = style
})

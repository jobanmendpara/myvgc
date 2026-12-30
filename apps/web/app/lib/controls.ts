/** The shapes a button or toggle can take, as the classes main.css draws them from. */
export const SHAPES = {
  slanted: '',
  unslanted: 'shape-unslanted',
  'slanted-flat': 'shape-flat',
  'unslanted-flat': 'shape-unslanted shape-flat',
}
export type Shape = keyof typeof SHAPES

// The look of the app's choice controls (Slant, MYVGC-944): a slanted block that fills with the
// foreground colour when its radio or checkbox is checked. `.slant` is in main.css.
export const SLANT_CHOICE =
  'slant choice font-heading flex cursor-pointer items-center justify-center font-semibold tracking-[0.06em] uppercase has-[:checked]:text-background has-[:checked]:[--slant:var(--foreground)] has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-solid has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50'

/** A Round's result as a slanted block. The word stays, so colour isn't the only signal. */
export const RESULT_SLANT = {
  win: 'slant font-heading text-sm font-bold tracking-[0.06em] text-white uppercase [--slant:#047857]',
  loss: 'slant font-heading text-sm font-bold tracking-[0.06em] text-white uppercase [--slant:#b91c1c]',
  tie: 'slant font-heading text-sm font-bold tracking-[0.06em] text-white uppercase [--slant:#52525b]',
}

import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Badge } from './Badge.vue'

// Slant (MYVGC-948): a slanted block in condensed capitals. The block is `.slant` in main.css.
export const badgeVariants = cva(
  'slant inline-flex min-h-5.5 w-fit shrink-0 items-center justify-center gap-1 px-2.5 py-0.5 mx-0.5 font-heading text-[0.85rem] leading-tight font-bold tracking-[0.06em] uppercase whitespace-nowrap [&>svg]:size-3 [&>svg]:pointer-events-none outline-ring focus-visible:outline-3 focus-visible:outline-solid',
  {
    variants: {
      variant: {
        default: 'text-primary-foreground [--slant:var(--primary)]',
        secondary: 'text-secondary-foreground',
        // Fixed, not the palette's: red only ever means an error.
        destructive: 'text-white [--slant:#b91c1c]',
        outline: 'text-foreground [--slant:transparent] [--slant-line:1.5px]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)
export type BadgeVariants = VariantProps<typeof badgeVariants>

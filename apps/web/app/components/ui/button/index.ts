import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'
import { SHAPES } from '@/lib/controls'

export { default as Button } from './Button.vue'

// Turbo (MYVGC-941): a slanted face on a solid bottom edge, with an upright label. The face is
// `.btn-face` in main.css; each variant gives it its colours.
const EDGED =
  'mb-1 [--line:color-mix(in_oklab,var(--foreground),var(--background)_78%)] [--edge:var(--line)] [--face:var(--card)] [--face-border:2px]'

export const buttonVariants = cva(
  "btn-face inline-flex items-center justify-center gap-2 whitespace-nowrap font-heading font-bold italic uppercase tracking-[0.05em] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-ring focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-offset-3",
  {
    variants: {
      variant: {
        default:
          'mb-1 text-primary-foreground [--face:var(--primary)] [--edge:color-mix(in_oklab,var(--primary),black_40%)]',
        destructive: `${EDGED} text-destructive [--line:var(--destructive)]`,
        outline: `${EDGED} text-foreground`,
        // The palette's second colour, or a neutral grey on the palettes without one.
        secondary:
          'mb-1 text-white [--face:color-mix(in_oklab,var(--swatch-third,#71717a),black_45%)] [--edge:color-mix(in_oklab,var(--swatch-third,#71717a),black_70%)]',
        ghost: 'text-foreground hover:[--face:var(--accent)]',
        link: 'btn-flat text-primary underline-offset-4 hover:underline',
      },
      shape: SHAPES,
      size: {
        default: 'h-11 px-4.5 text-lg has-[>svg]:px-3.5',
        xs: "h-7 gap-1 px-2.5 text-[13px] has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-9 gap-1.5 px-4 text-[15px] has-[>svg]:px-3',
        lg: 'h-13.5 px-7.5 text-[22px] has-[>svg]:px-5',
        icon: 'h-11 w-11.5 text-lg',
        'icon-xs': "size-6 [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'h-9 w-9.5',
        'icon-lg': 'h-13.5 w-14',
      },
    },
    compoundVariants: [
      // A ghost button that is only an icon, such as a slot's ⋮ or a close ✕, sits inside tiles
      // and rows: it has no slanted face and doesn't move, only a square tint under the pointer.
      {
        variant: 'ghost',
        size: ['icon', 'icon-xs', 'icon-sm', 'icon-lg'],
        class: 'btn-flat rounded-md hover:bg-foreground/8 hover:[--face:transparent]',
      },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
      shape: 'slanted',
    },
  },
)
export type ButtonVariants = VariantProps<typeof buttonVariants>

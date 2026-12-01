import { type InjectionKey, type Ref, inject, provide, ref } from 'vue'

const WHOLE_WIDTH: InjectionKey<Ref<boolean>> = Symbol('whole-width')

/**
 * Whether the page open in a list and detail layout wants the whole width, such as the Team
 * builder with a Pokémon build open in columns (DEV-302). While it's set, the list column steps
 * aside and the page drops its width limit (TeamBuilderPage). ListDetail provides it; outside one,
 * it's never set.
 */
export function provideWholeWidth(): Ref<boolean> {
  const wholeWidth = ref(false)
  provide(WHOLE_WIDTH, wholeWidth)
  return wholeWidth
}

export function useWholeWidth(): Ref<boolean> {
  return inject(WHOLE_WIDTH, () => ref(false), true)
}

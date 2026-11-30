import { type InjectionKey, type Ref, inject, provide, ref } from 'vue'

const DETAIL_FOCUS: InjectionKey<Ref<boolean>> = Symbol('detail-focus')

/**
 * Whether the page open in a list and detail layout wants the whole width, such as the Team
 * builder with a Pokémon build open in columns (DEV-302). While it's set, the list column steps
 * aside and the page drops its width limit. ListDetail provides it; outside one, it's never set.
 */
export function provideDetailFocus(): Ref<boolean> {
  const focus = ref(false)
  provide(DETAIL_FOCUS, focus)
  return focus
}

export function useDetailFocus(): Ref<boolean> {
  return inject(DETAIL_FOCUS, () => ref(false), true)
}

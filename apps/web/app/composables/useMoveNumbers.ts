import { movePowerAccuracy } from '@myvgc/core/schema'

/**
 * A move's power, accuracy and PP as its Pokédex entry and its Short card show them, such as
 * "40", "100%" and 12, by the same rule as a Pokémon build card's moves (`movePowerAccuracy`,
 * DEV-354). The Pokédex's details have every move's accuracy and PP, so until they arrive PP
 * shows "…".
 */
export function useMoveNumbers(move: MaybeRefOrGetter<string>) {
  const names = useChampionsNames()
  const pokedex = useChampionsPokedex()
  const details = computed(() => pokedex.data.value?.moves[toValue(move)])

  const shown = computed(() =>
    movePowerAccuracy(names.data.value?.powerAndAccuracy[toValue(move)], details.value),
  )
  const power = computed(() => shown.value.power)
  const accuracy = computed(() => shown.value.accuracy)
  const pp = computed(() => details.value?.pp ?? '…')

  return { details, power, accuracy, pp }
}

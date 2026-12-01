/**
 * A move's power, accuracy and PP as its Pokédex entry and its Short card show them, such as
 * "40", "100%" and 12. A status move does no damage, and a damaging move with no set power (Low
 * Kick) varies. The names list has only damaging moves' power; the Pokédex's details have every
 * move's accuracy and PP, so until they arrive those show "…".
 */
export function useMoveNumbers(move: MaybeRefOrGetter<string>) {
  const names = useChampionsNames()
  const pokedex = useChampionsPokedex()
  const details = computed(() => pokedex.data.value?.moves[toValue(move)])

  const power = computed(() => {
    if (details.value?.category === 'Status') return '—'
    const known = names.data.value?.powerAndAccuracy[toValue(move)]
    if (!known) return details.value ? '—' : '…'
    return known.power ?? 'Varies'
  })
  const accuracy = computed(() => {
    if (!details.value) return '…'
    return details.value.accuracy === null ? '—' : `${details.value.accuracy}%`
  })
  const pp = computed(() => details.value?.pp ?? '…')

  return { details, power, accuracy, pp }
}

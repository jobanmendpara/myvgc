import {
  MAX_TEAMSHEET_BYTES,
  MAX_TEAM_IMAGES,
  MAX_TEAM_IMAGE_BYTES,
  type ReadTeamView,
  type TeamReadingView,
  TEAM_IMAGE_TOO_LARGE,
  TEAM_IMAGE_TYPES,
  TEAMSHEET_TOO_LARGE,
  TOO_MANY_TEAM_IMAGES,
} from '@myvgc/core/schema'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { useOnline } from '@vueuse/core'
import { FetchError } from 'ofetch'
import { imageToUpload } from '@/lib/shrink-image'

/** The files the Teamsheet reader takes: Teamsheet PDFs. */
export const TEAM_FILE_TYPES = 'application/pdf,.pdf'
/** The files the image reader takes (ADR 24). No HEIC. */
export const TEAM_IMAGE_FILE_TYPES = [...TEAM_IMAGE_TYPES, '.png', '.jpg', '.jpeg', '.webp'].join(
  ',',
)

/**
 * Whether this install reads Teams from images (ADR 24). It's off unless the operator set a key,
 * and the image upload is hidden while it's off or not yet known (`undefined`).
 */
export function useImageReading() {
  const query = useQuery({
    queryKey: ['team-reading'],
    queryFn: () => $fetch<TeamReadingView>('/api/teams/read'),
    staleTime: 60 * 60 * 1000,
  })
  return computed(() => query.data.value?.images)
}

/**
 * Reads a Team from files the User chooses into a draft, through the API (ADR 24). Nothing is
 * saved and the files aren't kept. Reading needs the API, so it's online only (ADR 17).
 *
 * Bind `fileInput` to a hidden file input whose change calls `choose` (one Teamsheet PDF) or
 * `chooseImages` (1 to 8 screenshots, each scaled down before upload).
 */
export function useTeamReader(onRead?: (draft: ReadTeamView) => void) {
  const online = useOnline()
  const fileInput = ref<HTMLInputElement | null>(null)

  /** What a read of images is doing now, to show while it runs. */
  const imagesProgress = ref('')

  async function readImages(chosen: File[]) {
    imagesProgress.value = ''
    if (chosen.length > MAX_TEAM_IMAGES) throw new Error(TOO_MANY_TEAM_IMAGES)
    // One at a time, so a phone holds one decoded screenshot at once.
    const images: File[] = []
    for (const image of chosen) {
      imagesProgress.value = `Preparing image ${images.length + 1} of ${chosen.length}…`
      images.push(await imageToUpload(image))
    }
    // The size limit applies to what's sent, so a large photo that shrinks under it is read.
    if (images.some((image) => image.size > MAX_TEAM_IMAGE_BYTES))
      throw new Error(TEAM_IMAGE_TOO_LARGE)
    const body = new FormData()
    for (const image of images) body.append('image', image)
    imagesProgress.value = 'Uploading and reading…'
    return $fetch<ReadTeamView>('/api/teams/read/images', { method: 'POST', body })
  }

  const read = useMutation({
    // One file is a Teamsheet PDF, a list is images.
    mutationFn: (file: File | File[]) => {
      if (Array.isArray(file)) return readImages(file)
      if (file.size > MAX_TEAMSHEET_BYTES) throw new Error(TEAMSHEET_TOO_LARGE)
      const body = new FormData()
      body.append('file', file)
      return $fetch<ReadTeamView>('/api/teams/read', { method: 'POST', body })
    },
    networkMode: 'always',
    onSuccess: (draft) => onRead?.(draft),
    onSettled: () => {
      // So choosing the same file again reads it again.
      if (fileInput.value) fileInput.value.value = ''
    },
  })

  const failure = computed(() => {
    const error = read.error.value
    if (!error) return ''
    if (error instanceof FetchError) {
      if (error.statusCode === 401) return 'Your session has ended. Log in again to read a Team.'
      if (error.data?.error) return error.data.error as string
      return "Couldn't read the file. Check your connection and try again."
    }
    return error.message
  })

  function choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (file) read.mutate(file)
  }

  function chooseImages(event: Event) {
    const files = Array.from((event.target as HTMLInputElement).files ?? [])
    if (files.length > 0) read.mutate(files)
  }

  return { online, fileInput, read, imagesProgress, failure, choose, chooseImages }
}

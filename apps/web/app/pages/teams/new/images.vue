<script setup lang="ts">
import { MAX_TEAM_IMAGES, MAX_TEAM_IMAGE_MB } from '@myvgc/core/schema'
import { TEAM_IMAGE_FILE_TYPES } from '@/composables/useTeamReader'

useHead({ title: 'Read screenshots · MyVGC' })
const cancelTo = useNewTeamCancelTo()
const imageReading = useImageReading()
// Reading needs a connection (ADR 24); the Team read is then saved like one built by hand.
const { online, fileInput, read, failure, chooseImages } = useTeamReader()
const save = useSaveNewTeam()
// With a Pokémon build open in columns, the page takes the whole width.
const wholeWidth = useWholeWidth()
</script>

<template>
  <div class="mx-auto flex w-full flex-col gap-6" :class="wholeWidth ? 'max-w-none' : 'max-w-3xl'">
    <div>
      <h1 class="text-2xl font-semibold">Read screenshots</h1>
      <p class="text-muted-foreground text-sm">
        Choose screenshots of one Team, up to {{ MAX_TEAM_IMAGES }}: the Replica Team's "Moves &amp;
        More" and "Stats" tabs, and a Pokémon detail screen for each Pokémon. Other screens and
        photos aren't read. You can check and change everything before it's saved.
      </p>
    </div>

    <TeamBuilder
      v-if="read.data.value"
      :read="read.data.value"
      :save="save"
      :cancel-to="cancelTo"
    />

    <template v-else>
      <p
        v-if="imageReading"
        class="text-muted-foreground text-sm"
        data-testid="image-reading-notice"
      >
        The images are sent to Anthropic, whose AI model reads them. MyVGC doesn't keep them. PNG,
        JPEG or WebP, up to {{ MAX_TEAM_IMAGE_MB }} MB each.
      </p>
      <!-- Offline, whether this install reads images may not be known yet, so say what's needed. -->
      <p v-if="!online" class="text-muted-foreground text-sm" role="status">
        Reading screenshots needs a connection.
      </p>
      <p v-else-if="imageReading === false" class="text-muted-foreground text-sm" role="status">
        Reading screenshots isn't turned on for this install.
      </p>
      <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button as-child variant="outline" size="lg"
          ><NuxtLink :to="cancelTo">Cancel</NuxtLink></Button
        >
        <template v-if="imageReading">
          <input
            ref="fileInput"
            type="file"
            multiple
            :accept="TEAM_IMAGE_FILE_TYPES"
            class="sr-only"
            data-testid="team-image-files"
            @change="chooseImages"
          />
          <Button size="lg" :disabled="!online || read.isPending.value" @click="fileInput?.click()">
            {{ read.isPending.value ? 'Reading…' : 'Choose images' }}
          </Button>
        </template>
      </div>
      <Alert v-if="failure" variant="destructive" role="alert">
        <AlertDescription>{{ failure }}</AlertDescription>
      </Alert>
    </template>
  </div>
</template>

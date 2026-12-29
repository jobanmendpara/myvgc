<template>
  <!-- A bar along the top while a page change waits on the session check or a page load. -->
  <NuxtLoadingIndicator color="var(--primary)" />
  <!-- Keeps iOS from blurring the top of the Home Screen app (see --ios-top-edge in main.css).
       Above a page's sticky parts, below dialogs and drawers. -->
  <div class="bg-background fixed inset-x-0 top-0 z-30 h-(--ios-top-edge)" aria-hidden="true" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <UpdateBanner />
  <OfflineReadyToast />
  <UnsyncedChangesDialog />
</template>

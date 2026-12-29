<template>
  <div class="flex min-h-dvh flex-col">
    <header class="bg-background sticky top-0 z-30 border-b md:static">
      <div
        class="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
      >
        <div class="flex items-center gap-2">
          <p class="flex items-center gap-1.5 text-lg font-semibold">
            <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-[22%]" />
            MyVGC
          </p>
          <EnvironmentBadge />
        </div>
        <ThemePicker />
      </div>
    </header>
    <main class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-4">
      <slot />
    </main>
  </div>
</template>

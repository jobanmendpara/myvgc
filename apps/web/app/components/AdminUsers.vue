<script setup lang="ts">
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/vue-query'
import type { InfiniteData } from '@tanstack/vue-query'
import { refDebounced, useOnline } from '@vueuse/core'
import { SearchIcon } from '@lucide/vue'
import {
  ADMIN_USERS_KEY,
  type AdminUser,
  nextUsersOffset,
  roleChangeFailureMessage,
  usersEmptyText,
} from '@/lib/admin-users'

// The Users section of the Admin page, for the Superadmin only (ADR 38): a search by email over
// the Users, 50 at a time, each with an Admin switch that saves at once, with no confirmation, and
// an "Admins only" filter (DEV-461) that the API applies, so paging and search work on the Admins.
// A revoked Admin's row stays on screen, switch off, until the filter or the search changes.
// Online only, like the rest of the page; changes never go through the outbox.
type Page = { users: AdminUser[] }

const online = useOnline()
const queryClient = useQueryClient()

const search = ref('')
const q = refDebounced(
  computed(() => search.value.trim()),
  300,
)

// Like the search, the filter is local to the page, not in the address.
const adminsOnly = ref(false)

const list = useInfiniteQuery({
  queryKey: computed(() => [ADMIN_USERS_KEY, q.value, adminsOnly.value]),
  queryFn: ({ pageParam }) =>
    $fetch<Page>('/api/admin/users', {
      query: { q: q.value, role: adminsOnly.value ? 'admin' : undefined, offset: pageParam },
    }),
  initialPageParam: 0,
  getNextPageParam: (_last, pages) => nextUsersOffset(pages),
  staleTime: 0,
  gcTime: 0,
})
const users = computed(() => list.data.value?.pages.flatMap((page) => page.users) ?? [])

/** The role each switch shows while its change is on the way. */
const saving = reactive(new Map<string, AdminUser['role']>())
const failure = ref<string>()

const change = useMutation({
  networkMode: 'always',
  mutationFn: ({ user, role }: { user: AdminUser; role: AdminUser['role'] }) =>
    $fetch<AdminUser>(`/api/admin/users/${encodeURIComponent(user.id)}/role`, {
      method: 'PUT',
      body: { role },
    }),
  onMutate: ({ user, role }) => {
    failure.value = undefined
    saving.set(user.id, role)
  },
  onSuccess: (saved) => {
    queryClient.setQueriesData<InfiniteData<Page>>({ queryKey: [ADMIN_USERS_KEY] }, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              users: page.users.map((user) => (user.id === saved.id ? saved : user)),
            })),
          }
        : data,
    )
  },
  onError: (error, { user, role }) => {
    // The switch flips back to the saved role.
    failure.value = roleChangeFailureMessage(error, user.email, role === 'admin')
  },
  onSettled: (_saved, _error, { user }) => {
    saving.delete(user.id)
  },
})

const isAdmin = (user: AdminUser) => (saving.get(user.id) ?? user.role) === 'admin'
const setAdmin = (user: AdminUser, admin: boolean) =>
  change.mutate({ user, role: admin ? 'admin' : 'user' })
</script>

<template>
  <section id="users" aria-labelledby="users-heading" class="flex scroll-mt-4 flex-col gap-4">
    <div class="flex flex-col gap-1">
      <h2 id="users-heading" class="text-lg font-semibold">Users</h2>
      <p class="text-muted-foreground text-sm">
        An Admin can change the calendar. Each switch saves at once.
      </p>
    </div>

    <div class="relative">
      <SearchIcon
        class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        v-model="search"
        type="search"
        inputmode="email"
        autocomplete="off"
        placeholder="Search by email"
        aria-label="Search Users by email"
        class="pl-9"
      />
    </div>
    <!-- The chip DashboardFilters uses, on its own row under the search. A disabled chip dims whole. -->
    <div class="-mt-1">
      <label
        class="has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-ring/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 relative inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm has-[:focus-visible]:ring-3 sm:min-h-9 sm:px-3"
      >
        <input v-model="adminsOnly" type="checkbox" class="sr-only" :disabled="!online" />
        Admins only
      </label>
    </div>

    <Alert v-if="failure" variant="destructive" role="alert">
      <AlertDescription>{{ failure }}</AlertDescription>
    </Alert>
    <Alert v-if="list.isError.value && !list.data.value" variant="destructive" role="alert">
      <AlertDescription
        >Couldn't load the Users. Check your connection and try again.</AlertDescription
      >
    </Alert>

    <p v-if="list.isPending.value && online" class="text-muted-foreground text-sm" role="status">
      Loading Users…
    </p>
    <p
      v-else-if="list.isSuccess.value && users.length === 0"
      class="text-muted-foreground text-sm"
      role="status"
    >
      {{ usersEmptyText(adminsOnly, q) }}
    </p>
    <ul
      v-else-if="users.length > 0"
      class="divide-y rounded-md border"
      aria-labelledby="users-heading"
    >
      <li v-for="user in users" :key="user.id" class="flex min-h-14 items-center gap-3 px-3 py-2">
        <span :id="`user-${user.id}`" class="min-w-0 flex-1 text-sm font-medium break-all">{{
          user.email
        }}</span>
        <Label class="group text-muted-foreground shrink-0 py-2 font-normal">
          <span class="group-has-[:disabled]:opacity-50">Admin</span>
          <Switch
            :model-value="isAdmin(user)"
            :disabled="!online || saving.has(user.id)"
            :aria-describedby="`user-${user.id}`"
            @update:model-value="setAdmin(user, $event)"
          />
        </Label>
      </li>
    </ul>

    <div v-if="list.hasNextPage.value">
      <Button
        variant="outline"
        :disabled="!online || list.isFetchingNextPage.value"
        @click="list.fetchNextPage()"
      >
        {{ list.isFetchingNextPage.value ? 'Loading…' : 'Show more Users' }}
      </Button>
    </div>
  </section>
</template>

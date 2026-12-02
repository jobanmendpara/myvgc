<script setup lang="ts">
import { authClient } from '@/lib/auth-client'

definePageMeta({ layout: 'auth' })

const emailOrUsername = ref('')
const password = ref('')
// Every User signs in by email; only the Superadmin has a username (ADR 38).
const login = useAuthForm(() => {
  const value = emailOrUsername.value.trim()
  return value.includes('@')
    ? authClient.signIn.email({ email: value, password: password.value })
    : authClient.signIn.username({ username: value, password: password.value })
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-2xl">Log in</CardTitle>
      <CardDescription>Welcome back to MyVGC.</CardDescription>
    </CardHeader>
    <CardContent>
      <form class="flex flex-col gap-4" @submit.prevent="login.mutate()">
        <div class="flex flex-col gap-2">
          <Label for="login">Email or username</Label>
          <Input
            id="login"
            v-model="emailOrUsername"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            required
          />
        </div>
        <div class="flex flex-col gap-2">
          <Label for="password">Password</Label>
          <Input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
          />
        </div>
        <Alert v-if="login.error.value" variant="destructive" role="alert">
          <AlertDescription>{{ login.error.value.message }}</AlertDescription>
        </Alert>
        <Button type="submit" size="lg" :disabled="login.isPending.value">
          {{ login.isPending.value ? 'Logging in…' : 'Log in' }}
        </Button>
      </form>
    </CardContent>
    <CardFooter class="text-muted-foreground text-sm">
      <p>
        New here?
        <NuxtLink to="/signup" class="text-foreground underline underline-offset-4">
          Create an account
        </NuxtLink>
      </p>
    </CardFooter>
  </Card>
</template>

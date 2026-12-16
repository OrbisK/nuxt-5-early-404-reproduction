export default defineNuxtPlugin(async () => {
  const user = useState<{ name: string } | null>('user', () => null)
  user.value = await $fetch<{ name: string }>('/api/session').catch(() => null)
})

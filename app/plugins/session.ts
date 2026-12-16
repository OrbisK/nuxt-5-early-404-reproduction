export default defineNuxtPlugin(async () => {
  await $fetch('/api/session').catch(() => {})
})

<template>
  <p>Hello {{ user?.name ?? 'guest' }}</p>
</template>

<script setup lang="ts">
const user = useState<{ name: string } | null>('user')
</script>

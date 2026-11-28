<template>
  <img
    class="user-avatar"
    :src="src"
    :alt="alt"
    :width="size"
    :height="size"
    loading="lazy"
  />
</template>

<script setup>
// A user's avatar: one of the animals in shared/userSettings.json (no
// uploads). Unknown or missing keys show the bear.
import { computed } from 'vue'
import { avatarUrl } from '@/settings/avatars'

const props = defineProps({
  avatar: { type: String, default: null },
  size: { type: Number, default: 40 },
  alt: { type: String, default: '' }
})

const src = computed(() => avatarUrl(props.avatar))
</script>

<style scoped>
.user-avatar {
  display: inline-block;
  border-radius: 37%;
  object-fit: cover;
  flex-shrink: 0;
}
</style>

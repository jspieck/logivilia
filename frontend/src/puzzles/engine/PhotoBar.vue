<template>
  <div v-if="photo.photo.value" class="tool-group photo-bar" role="group" :aria-label="$t('editor.photo.title')">
    <button type="button" class="tool" :class="{ active: photo.visible.value }" :aria-pressed="photo.visible.value" :title="$t('editor.photo.toggleTitle')"
            @click="photo.toggle">
      <ion-icon name="image-outline"></ion-icon><span>{{ $t('editor.photo.title') }}</span>
    </button>
    <input :value="photo.strength.value" type="range" min="10" max="100" :disabled="!photo.visible.value" :aria-label="$t('editor.photo.strength')" :title="$t('editor.photo.strength')"
           @input="photo.setStrength(Number($event.target.value))">
    <button type="button" class="tool" :title="$t('editor.photo.remove')" :aria-label="$t('editor.photo.remove')" @click="photo.remove">
      <ion-icon name="close-outline"></ion-icon>
    </button>
  </div>
</template>

<script setup>
// Shows, fades and removes the picture behind the drawing (usePhoto.js).
defineProps({ photo: { type: Object, required: true } })
</script>

<style lang="scss" scoped>
@import './editor.scss';

.photo-bar input { width: 110px; accent-color: #7957d5; }
</style>

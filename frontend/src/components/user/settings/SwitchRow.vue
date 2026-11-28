<template>
  <div class="ua-setting-row">
    <div>
      <div class="ua-setting-label">{{ label }}</div>
      <div v-if="desc" class="ua-muted ua-setting-desc">{{ desc }}</div>
    </div>
    <button
      type="button"
      class="ua-switch"
      role="switch"
      :aria-checked="modelValue ? 'true' : 'false'"
      :aria-label="label"
      :disabled="disabled"
      @click="$emit('update:modelValue', !modelValue)"
    ><span class="ua-switch-knob"></span></button>
  </div>
</template>

<script setup>
// One on/off setting: label and description on the left, switch on the right.
defineProps({
  label: { type: String, required: true },
  desc: { type: String, default: '' },
  modelValue: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})
defineEmits(['update:modelValue'])
</script>

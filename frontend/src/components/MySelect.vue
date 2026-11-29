<template>
  <div :class="clicked ? 'selectBox clicked' : 'selectBox'" :disabled="isDisabled">
    <select class="fpfSelect"
      v-model="selectedOption"
      :disabled="isDisabled"
      @click="clicked = !clicked">
      <option v-for="[i, option] in options.entries()" :value="option" :key="`sel${i}`">
        {{ formatOption ? formatOption(option) : option }}
      </option>
    </select>
    <ion-icon class="select-icon" name="caret-down-outline"></ion-icon>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: [String, Number], // Allow both String and Number
  options: Array,
  isDisabled: Boolean,
  // Optional display text for each option (the value stays unchanged).
  formatOption: Function
})

const emit = defineEmits(['update:modelValue'])

const selectedOption = ref(props.modelValue)
const clicked = ref(false)

// Watch for parent changes
watch(() => props.modelValue, (newValue) => {
  selectedOption.value = newValue
})

// Watch for local changes
watch(selectedOption, (newValue) => {
  emit('update:modelValue', newValue)
})
</script>

<style scoped lang="scss">
// A native select with our own caret; theme tokens for light and dark mode.
select {
  -webkit-appearance: none;
  appearance: none;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  height: 36px;
  min-width: 110px;
  padding: 0 32px 0 12px;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  border-radius: 8px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #202124);
  cursor: pointer;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;

  &:hover:not(:disabled) { border-color: #9b88dd; }
  &:focus-visible { border-color: #7957d5; box-shadow: 0 0 0 3px rgba(121, 87, 213, 0.25); }
  &:disabled { cursor: default; opacity: 0.75; }
}

.select-icon {
  font-size: 1.1em;
  position: absolute;
  right: 10px;
  top: 50%;
  margin-top: -0.55em;
  color: var(--lv-muted, #6b6f86);
  transition: transform 0.3s;
  pointer-events: none;
}

.selectBox {
  position: relative;
  display: inline-block;

  &.clicked .select-icon { transform: rotate(180deg); }
}
</style>

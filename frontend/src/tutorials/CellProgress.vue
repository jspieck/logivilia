<template>
  <span class="cells" :class="`is-${size}`" role="img" :aria-label="label">
    <span v-for="(state, i) in states" :key="i" class="cell" :class="`is-${state}`"></span>
  </span>
</template>

<script setup>
// A path's progress as a row of grid cells, filled like nonogram cells:
// 'done' filled in the type colour, 'current' outlined, 'todo' empty.
defineProps({
  states: { type: Array, required: true },
  label: { type: String, required: true },
  size: { type: String, default: 'md' }
})
</script>

<style scoped lang="scss">
.cells {
  display: inline-flex;
  gap: 4px;
}

.cell {
  width: 16px;
  height: 16px;
  border-radius: 3px;
  border: 1px solid var(--lv-border-strong, #cfcfe0);
  background: var(--lv-surface, #ffffff);

  &.is-done {
    border-color: var(--type, #7957d5);
    background: var(--type, #7957d5);
  }

  &.is-current {
    border: 2px solid var(--type, #7957d5);
  }
}

.is-sm .cell {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}
</style>

<script setup>
// The player's answer: one row per value of the first category, a select
// per other category. Answers are keyed "i_j" (row i, category j + 1).
// `wrong`: keys of answers "Prüfen" found wrong (outlined red).

import { useI18n } from 'vue-i18n'
import MySelect from '@/components/MySelect.vue'

const { t } = useI18n()
defineProps({
  attributes: { type: Array, required: true },
  solved: { type: Boolean, default: false },
  wrong: { type: Set, default: () => new Set() },
  // In a lesson: the current step is about the answer table.
  highlighted: { type: Boolean, default: false }
})
const inputs = defineModel({ type: Object, required: true })
</script>

<template>
  <section class="solution-section" :class="{ 'tutorial-hot': highlighted }">
    <h3>{{ t('logical.solution') }}</h3>
    <div class="solution-table">
      <table class="data-table">
        <thead>
          <tr>
            <th v-for="attr in attributes" :key="attr.name" scope="col">{{ attr.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(v, i) in attributes[0].values" :key="i">
            <th scope="row">{{ v }}</th>
            <td v-for="(attr, j) in attributes.slice(1)" :key="j" :data-title="attr.name" :class="{ wrong: wrong.has(i + '_' + j) }">
              <MySelect
                :options="attr.values"
                :is-disabled="solved"
                v-model="inputs[i + '_' + j]"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style lang="scss" scoped>
@import './logical.scss';

// A lesson step points at the table (--type: the lesson's type colour).
.solution-section.tutorial-hot {
  padding: 10px;
  margin: -10px;
  border-radius: 12px;
  box-shadow: 0 0 0 2px var(--type, #262664);
}

.solution-table {
  overflow-x: auto;

  table {
    border-collapse: separate;
    border-spacing: 0;
    min-width: 100%;
    border: 1px solid var(--lv-border, #e5e7eb);
    border-radius: 10px;
    overflow: hidden;
  }

  th, td {
    padding: 8px 12px;
    border-bottom: 1px solid var(--lv-border, #eef0f3);
    text-align: left;
    vertical-align: middle;
  }

  tbody tr:last-child th,
  tbody tr:last-child td { border-bottom: none; }

  thead th {
    background: var(--lv-surface-3, #f3f4f6);
    color: var(--lv-heading, #262664);
    font-weight: 600;
  }

  td.wrong :deep(select),
  td.wrong :deep(.select select) {
    border-color: #dc2626;
    box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.25);
  }

  tbody th {
    font-weight: 600;
    background: var(--lv-surface-2, #fafbfc);
    white-space: nowrap;
  }
}
</style>

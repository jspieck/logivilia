<template>
  <button type="button" class="button is-small rules-button no-print" :title="t('puzzleRules.buttonTitle')" @click="open">
    <ion-icon name="book-outline" aria-hidden="true"></ion-icon>
    <span>{{ t('puzzleRules.button') }}</span>
  </button>

  <!-- Native <dialog>: focus stays inside, Esc closes, a click on the
       dimmed backdrop closes too. -->
  <dialog ref="dialog" class="rules-dialog" :style="typeStyle" :aria-labelledby="titleId" @click="onBackdrop">
    <div class="rules-body">
      <header class="rules-head">
        <h2 :id="titleId">{{ t('puzzleRules.title', { type: t(`puzzleTypes.${type}`) }) }}</h2>
        <button type="button" class="rules-close" :aria-label="t('puzzleRules.close')" @click="close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div class="rules-scroll">
        <section>
          <h3>{{ t('puzzleRules.goal') }}</h3>
          <TutorialText :text="rules.goal" />
          <TutorialText v-if="mosaic" class="mosaic-note" :text="MOSAIC_NOTE" />
        </section>

        <section>
          <h3>{{ t('puzzleRules.rules') }}</h3>
          <ol class="rule-list">
            <TutorialText v-for="(rule, i) in rules.rules" :key="i" tag="li" :text="rule" />
          </ol>
        </section>

        <section>
          <h3>{{ t('puzzleRules.controls') }}</h3>
          <ul class="plain-list">
            <TutorialText v-for="(item, i) in rules.controls" :key="i" tag="li" :text="item" />
          </ul>
        </section>

        <section>
          <h3>{{ t('puzzleRules.helpers') }}</h3>
          <ul class="plain-list">
            <TutorialText v-for="(item, i) in rules.helpers" :key="i" tag="li" :text="item" />
          </ul>
        </section>

        <section class="learn-box">
          <h3>{{ t('puzzleRules.strategy') }}</h3>
          <TutorialText :text="rules.strategy" />
          <p v-if="hasTutorial" class="learn-lead">{{ t('puzzleRules.learnLead') }}</p>
        </section>
      </div>

      <footer class="rules-foot">
        <button type="button" class="button" @click="close">{{ t('puzzleRules.close') }}</button>
        <router-link v-if="hasTutorial" class="button learn-link" :to="`/lernen/${type}`" @click="close">
          <ion-icon name="school-outline" aria-hidden="true"></ion-icon>
          <span>{{ t('puzzleRules.learn') }}</span>
        </router-link>
      </footer>
    </div>
  </dialog>
</template>

<script setup>
// "Spielregeln" button of the puzzle page: opens the full rules of the type
// (./rules.js), how to play, the helpers, and a way into its learning path.
import { computed, ref, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import TutorialText from '@/tutorials/TutorialText.vue'
import { TYPE_COLORS } from './typeColors'
import { RULES, MOSAIC_NOTE } from './rules'
import { TUTORIAL_TYPES } from '@/tutorials/index.js'

const props = defineProps({
  type: { type: String, required: true },
  mosaic: { type: Boolean, default: false }
})

const { t } = useI18n()
const dialog = ref(null)
const titleId = `rules-title-${Math.random().toString(36).slice(2, 8)}`

// Blocklogs and 3D nonograms have no learning path yet.
const hasTutorial = computed(() => TUTORIAL_TYPES.includes(props.type))
const rules = computed(() => RULES[props.type])
const typeStyle = computed(() => TYPE_COLORS[props.type]
  ? { '--type': TYPE_COLORS[props.type].main, '--type-soft': TYPE_COLORS[props.type].soft, '--type-text': TYPE_COLORS[props.type].text }
  : {})

const open = () => dialog.value?.showModal()
const close = () => dialog.value?.close()
// The dialog element itself is only hit outside .rules-body: the backdrop.
const onBackdrop = (event) => { if (event.target === dialog.value) close() }

onBeforeUnmount(close)
</script>

<style lang="scss" scoped>
.rules-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.rules-dialog {
  width: calc(100% - 32px);
  max-width: 640px;
  max-height: 88dvh;
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #262664);
  box-shadow: 0 12px 40px rgba(20, 20, 50, 0.25);

  &::backdrop {
    background: rgba(20, 20, 50, 0.45);
  }
}

.rules-body {
  display: flex;
  flex-direction: column;
  max-height: 88dvh;
}

.rules-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 8px 10px 22px;
  border-bottom: 1px solid var(--lv-border-soft, #ececf3);

  h2 {
    margin: 0;
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--lv-heading, #262664);
  }
}

.rules-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: inherit;
  cursor: pointer;

  &:hover { background: var(--lv-border-soft, #ececf3); }
}

.rules-scroll {
  overflow-y: auto;
  padding: 6px 22px 18px;
  line-height: 1.55;

  section { margin-top: 16px; }

  h3 {
    margin: 0 0 6px;
    font-size: 1rem;
    font-weight: 700;
    color: var(--lv-heading, #262664);
  }

  p { margin: 0 0 6px; }
}

.rule-list {
  margin: 0;
  padding-left: 1.4em;

  li { margin-bottom: 6px; padding-left: 2px; }
  li::marker { font-weight: 700; color: var(--lv-heading, #262664); }
}

.plain-list {
  margin: 0;
  padding-left: 1.2em;
  list-style: disc;

  li { margin-bottom: 6px; }
}

.mosaic-note {
  margin-top: 8px !important;
  color: var(--lv-muted, #555577);
}

.learn-box {
  padding: 12px 16px;
  border-left: 4px solid var(--type, #7957d5);
  background: var(--type-soft, #efeafc);

  .learn-lead {
    margin: 8px 0 0;
    color: var(--lv-muted, #555577);
    font-size: 0.95rem;
  }
}

.rules-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 22px;
  border-top: 1px solid var(--lv-border-soft, #ececf3);
}

.learn-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-color: var(--type, #7957d5);
  background: var(--type, #7957d5);
  color: var(--type-text, #ffffff);

  &:hover { filter: brightness(1.06); color: var(--type-text, #ffffff); }
}

@media (max-width: 600px) {
  .rules-dialog {
    width: 100%;
    max-width: none;
    margin: auto auto 0;
    border-radius: 14px 14px 0 0;
  }

  .rules-scroll { padding: 4px 16px 14px; }
  .rules-head { padding-left: 16px; }
  .rules-foot { padding: 10px 16px; }
}
</style>

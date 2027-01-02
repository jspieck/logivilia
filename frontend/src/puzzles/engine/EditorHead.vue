<template>
  <header class="editor-head">
    <h1 class="page-title">{{ title }}</h1>
    <div class="head-actions">
      <button v-if="canImport" type="button" class="button" @click="$emit('import')">
        <ion-icon name="image-outline"></ion-icon><span>{{ $t('editor.importTitle') }}</span>
      </button>
      <button type="button" class="button" :disabled="!canTest" @click="$emit('test')">{{ $t('editor.test') }}</button>
      <button type="button" class="button is-primary" :disabled="!canSave || saving" @click="$emit('save')">
        {{ saving ? $t('editor.saving') : editing ? $t('editor.saveChanges') : isAdmin ? $t('editor.publish') : $t('editor.submit') }}
      </button>
    </div>
    <div class="head-notes">
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <p v-if="!store.isUserLoggedIn" class="muted">{{ $t('editor.loginToPublish') }}</p>
      <p v-else-if="store.user && store.user.emailVerified === false" class="muted">{{ $t('editor.verifyToPublish') }}</p>
      <p v-else-if="blocker" class="muted">{{ blocker }}</p>
      <p v-else-if="!editing && !isAdmin" class="muted">{{ $t('editor.reviewNotice') }}</p>
      <p v-if="draftStatus" class="muted draft-status">{{ $t(`editor.draft.${draftStatus}`) }}</p>
    </div>
  </header>
</template>

<script setup>
// Top of a puzzle editor: import, test play and publishing, with the reason
// why publishing is not possible yet right below.
import { computed } from 'vue'
import { useMainStore } from '@/store/store'

defineProps({
  title: { type: String, required: true },
  editing: { type: Boolean, default: false },
  canImport: { type: Boolean, default: true },
  canTest: { type: Boolean, default: true },
  canSave: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  blocker: { type: String, default: '' },
  error: { type: String, default: '' },
  draftStatus: { type: String, default: '' }
})
defineEmits(['import', 'test', 'save'])

const store = useMainStore()
// Admins publish directly; everyone else submits for review.
const isAdmin = computed(() => store.user?.role === 'Admin')
</script>

<style lang="scss" scoped>
@import './editor.scss';

.editor-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 14px;
}

.page-title { flex: 1 1 220px; margin: 0; }

.head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  ion-icon { margin-right: 6px; font-size: 18px; }
}

.head-notes {
  flex-basis: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 18px;
  // Room for the line even without one: notes come and go while drawing, and
  // the grid below must not move.
  min-height: 20px;
}
</style>

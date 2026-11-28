<template>
  <template v-if="!loading">
    <OwnerOverview v-if="!visitorView" />

    <div v-else class="tab-stack">
      <div class="two-cols">
        <TypeCounts :title="t('user.solved')" :counts="user.stats?.solved" />
        <TypeCounts :title="t('user.created')" :counts="user.stats?.created" />
      </div>

      <section v-if="user.bio" class="ua-card">
        <h2>{{ t('user.about') }}</h2>
        <p class="bio">{{ user.bio }}</p>
      </section>
    </div>
  </template>
</template>

<script setup>
// '' tab of /user/:id: the owner's Übersicht (OwnerOverview), or the public
// profile for visitors (and for the owner with ?ansicht=oeffentlich), which
// shows the solved and created counts and "Über mich" until Phase 5.
import { useI18n } from 'vue-i18n'
import { useUserArea } from './userArea'
import TypeCounts from './TypeCounts.vue'
import OwnerOverview from './OwnerOverview.vue'

const { t } = useI18n()
const { user, loading, visitorView } = useUserArea()
</script>

<style lang="scss" scoped>
.tab-stack { display: flex; flex-direction: column; gap: 20px; }

.two-cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 20px;
}

.bio {
  margin: 10px 0 0;
  font-size: 15px;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>

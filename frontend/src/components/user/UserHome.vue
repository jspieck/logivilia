<template>
  <LoadingBlocks v-if="loading" :rows="[[260], [180, 180]]" />
  <template v-else>
    <OwnerOverview v-if="!visitorView" />
    <PublicProfile v-else />
  </template>
</template>

<script setup>
// '' tab of /user/:id: the owner's Übersicht (OwnerOverview), or the public
// profile (PublicProfile) for visitors and for the owner with
// ?ansicht=oeffentlich.
import { useUserArea } from './userArea'
import LoadingBlocks from './LoadingBlocks.vue'
import OwnerOverview from './OwnerOverview.vue'
import PublicProfile from './PublicProfile.vue'

const { loading, visitorView } = useUserArea()
</script>

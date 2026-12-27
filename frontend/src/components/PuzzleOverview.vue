<template>
  <div class="overviewPage">
    <h2 ref="titleEl" class="tableTitle">{{ title }}</h2>

    <!-- Phone / tablet: search, then a Filter and a Sort button that open
         bottom sheets, then the active filters as removable chips. -->
    <div v-if="isCompact" class="compact-bar">
      <input
        v-model="search"
        type="search"
        class="autocomplete-input overview-search"
        :placeholder="t('overview.search')"
        :aria-label="t('overview.search')"
        spellcheck="false"
      >
      <div class="compact-buttons">
        <button type="button" class="bar-button" aria-haspopup="dialog" @click="openSheet(filterSheet)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          {{ t('overview.filters') }}
          <span v-if="chips.length" class="badge">
            {{ chips.length }}<span class="is-sr-only">{{ t('overview.activeFilters') }}</span>
          </span>
        </button>
        <button type="button" class="bar-button sort-button" aria-haspopup="dialog" @click="openSheet(sortSheet)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></svg>
          <span class="is-sr-only">{{ t('overview.sortBy') }}:</span>
          <span class="sort-label">{{ sortLabel }}</span>
        </button>
      </div>
      <div v-if="chips.length" class="chips">
        <button
          v-for="chip in chips"
          :key="chip.key"
          type="button"
          class="chip"
          :aria-label="t('overview.removeFilter', { name: chip.label })"
          @click="clearFilter(chip.key)"
        >
          {{ chip.label }}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <button type="button" class="chip-reset" @click="resetFilters">{{ t('overview.resetAll') }}</button>
      </div>
      <p class="result-count" aria-live="polite">{{ loading && !total ? t('overview.loading') : t('overview.count', { n: total }, total) }}</p>
    </div>

    <div v-else class="overview-filters" role="group" :aria-label="t('overview.filters')">
      <input
        v-model="search"
        type="search"
        class="autocomplete-input overview-search"
        :placeholder="t('overview.search')"
        :aria-label="t('overview.search')"
        spellcheck="false"
      >
      <label v-if="showSize" class="filter">
        <span>{{ t('overview.size') }}</span>
        <select v-model="filters.size">
          <option value="">{{ t('overview.any') }}</option>
          <option v-for="s in SIZES" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </label>
      <label v-if="showSize" class="filter">
        <span>{{ t('overview.colors') }}</span>
        <select v-model="filters.colors">
          <option value="">{{ t('overview.any') }}</option>
          <option v-for="c in COLORS" :key="c" :value="c">{{ c === 4 ? '4+' : c }}</option>
        </select>
      </label>
      <label class="filter">
        <span>{{ t('overview.difficulty') }}</span>
        <select v-model="filters.difficulty">
          <option value="">{{ t('overview.any') }}</option>
          <option v-for="d in 5" :key="d" :value="d">{{ d }}</option>
        </select>
      </label>
      <label class="filter">
        <span>{{ t('overview.rating') }}</span>
        <select v-model="filters.rating">
          <option value="">{{ t('overview.any') }}</option>
          <option v-for="r in [2, 3, 4]" :key="r" :value="r">{{ t('overview.atLeastStars', { n: r }) }}</option>
        </select>
      </label>
      <label v-if="hasMosaics" class="filter">
        <span>{{ t('mosaic.tag') }}</span>
        <select v-model="filters.mosaic">
          <option value="">{{ t('overview.any') }}</option>
          <option v-for="m in MOSAICS" :key="m" :value="m">{{ t(`overview.mosaic.${m}`) }}</option>
        </select>
      </label>
      <label class="filter">
        <span>{{ t('overview.author') }}</span>
        <input v-model="filters.author" type="search" spellcheck="false" class="author-input">
      </label>
      <label v-if="isUserLoggedIn" class="filter filter-check">
        <input v-model="filters.unsolved" type="checkbox">
        <span>{{ t('overview.unsolvedOnly') }}</span>
      </label>
      <button v-if="hasFilters" type="button" class="button is-small is-light" @click="resetFilters">
        {{ t('overview.resetFilters') }}
      </button>
    </div>

    <o-table
      :key="tableKey"
      v-model:current-page="currentPage"
      :default-sort="tableSort"
      :data="rows"
      :paginated="!isCompact"
      :mobile-breakpoint="COMPACT_WIDTH"
      backend-pagination
      backend-sorting
      :total="total"
      :per-page="perPage"
      :class="{ 'is-stale': loading }"
      :aria-next-label="t('table.next')"
      :aria-previous-label="t('table.previous')"
      :aria-page-label="t('table.page')"
      :aria-current-label="t('table.current')"
      @sort="onSort"
    >
      <!-- On a phone (Oruga's mobile cards) a row shows only this cell, as
           two lines: name and status, then difficulty, size/colours, rating
           and date. The other cells (.col-extra, .col-status) are hidden. -->
      <o-table-column field="name" :label="t('overview.name')" v-slot="props" sortable :td-attrs="NAME">
        <div class="name-cell">
          <div class="name-line">
            <router-link :to="{ path: `/puzzle/${props.row.id}`, query: linkQuery }" class="navLink">{{ localName(props.row, locale) }}</router-link>
            <span v-if="props.row.tiled" class="mosaic-badge" :title="t('overview.mosaic.title')">{{ t('mosaic.tag') }}</span>
            <!-- On a card only solved puzzles are marked. -->
            <span v-if="props.row.solved" class="mobile-only solved-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
              {{ t('overview.solved') }}
            </span>
          </div>
          <div class="mobile-only name-meta">
            <span
              class="meta-item"
              role="img"
              :title="`${t('overview.difficulty')} ${props.row.difficulty}/5`"
              :aria-label="`${t('overview.difficulty')} ${props.row.difficulty}/5`"
            >
              <span class="pips" aria-hidden="true">
                <span v-for="n in 5" :key="n" class="pip" :class="{ on: n <= props.row.difficulty }"></span>
              </span>
            </span>
            <span v-if="hasScore && scoreTier(props.row.score)" class="meta-item" :title="scoreTitle(props.row.score)">
              <span class="tier" :class="`tier-${scoreTier(props.row.score).index}`">{{ t(`overview.tiers.${scoreTier(props.row.score).key}`) }}</span>
            </span>
            <span v-if="showSize && props.row.width" class="meta-item" :title="t('overview.size')">
              {{ sizeText(props.row) }}
              <span v-if="props.row.colors" class="swatches" aria-hidden="true">
                <span v-for="(c, i) in props.row.colors" :key="i" class="swatch" :style="{ background: c }"></span>
              </span>
            </span>
            <span v-if="props.row.avgRating" class="meta-item rating" :title="t('overview.rating')">
              <ion-icon name="star" aria-hidden="true"></ion-icon>
              <span class="is-sr-only">{{ t('overview.rating') }}</span>
              {{ ratingText(props.row.avgRating) }}
            </span>
            <span v-if="props.row.avgSeconds != null" class="meta-item" :title="avgTimeTitle(props.row)">
              <ion-icon name="time-outline" aria-hidden="true"></ion-icon>
              <span class="is-sr-only">{{ t('overview.avgTime') }}</span>
              {{ formatTime(props.row.avgSeconds) }}
            </span>
            <span class="meta-item date" :title="t('overview.date')">{{ shortDate(props.row.date) }}</span>
          </div>
        </div>
      </o-table-column>
      <o-table-column field="difficulty" :label="t('overview.difficulty')" v-slot="props" sortable :td-attrs="EXTRA">
        {{ props.row.difficulty }}
      </o-table-column>
      <!-- Open-ended difficulty score (all but logicals): its tier and the number. -->
      <o-table-column v-if="hasScore" field="score" :label="t('overview.score')" v-slot="props" sortable :td-attrs="EXTRA">
        <span v-if="scoreTier(props.row.score)" class="score-cell" :title="scoreTitle(props.row.score)">
          <span class="tier" :class="`tier-${scoreTier(props.row.score).index}`">{{ t(`overview.tiers.${scoreTier(props.row.score).key}`) }}</span>
          <span class="score-number">{{ shortScore(props.row.score, locale) }}</span>
        </span>
        <span v-else class="muted-dash">–</span>
      </o-table-column>
      <template v-if="showSize">
        <!-- One column for both sides (sorted by width); saves room for Wert and Ø Zeit. -->
        <o-table-column field="width" :label="t('overview.size')" v-slot="props" sortable :td-attrs="EXTRA">
          <span class="size-cell">{{ sizeText(props.row) }}</span>
        </o-table-column>
        <o-table-column field="numColor" :label="t('overview.colors')" v-slot="props" sortable :td-attrs="EXTRA">
          <span class="color-count">
            {{ props.row.numColor }}
            <span v-if="props.row.colors" class="swatches" aria-hidden="true">
              <span v-for="(c, i) in props.row.colors" :key="i" class="swatch" :style="{ background: c }"></span>
            </span>
          </span>
        </o-table-column>
      </template>
      <o-table-column field="avgRating" :label="t('overview.rating')" v-slot="props" sortable :td-attrs="EXTRA">
        <StarRating :model-value="props.row.avgRating || 0" :max="5" disabled />
      </o-table-column>
      <o-table-column field="avgSeconds" :label="t('overview.avgTime')" v-slot="props" sortable :td-attrs="EXTRA">
        <span v-if="props.row.avgSeconds != null" class="avg-time" :title="avgTimeTitle(props.row)">{{ formatTime(props.row.avgSeconds) }}</span>
        <span v-else class="muted-dash" :title="t('overview.noTimes')">–</span>
      </o-table-column>
      <o-table-column field="date" :label="t('overview.date')" v-slot="props" sortable :td-attrs="EXTRA">
        <span class="tag is-light">{{ new Date(props.row.date).toLocaleDateString(locale) }}</span>
      </o-table-column>
      <!-- The status is in the name cell on a phone. -->
      <o-table-column field="solved" :label="t('overview.status')" v-slot="props" :sortable="isUserLoggedIn" :td-attrs="STATUS">
        <span v-if="props.row.solved" class="tag is-success">{{ t('overview.solved') }}</span>
        <span v-else class="tag is-danger is-light">{{ t('overview.unsolved') }}</span>
      </o-table-column>

      <template #empty>
        <p class="overview-empty">
          {{ loading ? t('overview.loading') : failed ? t('overview.failed') : t('overview.empty') }}
        </p>
      </template>

      <!-- Rendered on the left of Oruga's page buttons. -->
      <template #bottom-left>
        <div class="table-controls">
          <label class="control">
            {{ t('table.perPage') }}
            <select v-model.number="perPage">
              <option v-for="n in PAGE_SIZES" :key="n" :value="n">{{ n }}</option>
            </select>
          </label>
          <span class="range">{{ t('table.range', range) }}</span>
          <form v-if="pageCount > 1" class="control" @submit.prevent="jump">
            <label :for="jumpId">{{ t('table.goTo') }}</label>
            <input :id="jumpId" v-model.number="jumpTo" type="number" min="1" :max="pageCount" :placeholder="`1–${pageCount}`">
            <button type="submit" class="button is-small">{{ t('table.go') }}</button>
          </form>
        </div>
      </template>
    </o-table>

    <!-- Phone / tablet paging: ‹ Seite [n] von m ›, then range and page size. -->
    <nav v-if="isCompact && total" class="compact-pager" :aria-label="t('table.pages')">
      <div class="pager-row">
        <button
          type="button"
          class="pager-step"
          :disabled="currentPage <= 1"
          :aria-label="t('table.previous')"
          @click="goToPage(currentPage - 1)"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
        </button>
        <label class="pager-page">
          <span>{{ t('table.page') }}</span>
          <select :value="currentPage" @change="goToPage(Number($event.target.value))" :aria-label="t('table.choosePage')">
            <option v-for="n in pageCount" :key="n" :value="n">{{ n }}</option>
          </select>
          <span class="pager-of">{{ t('table.of', { n: pageCount }) }}</span>
        </label>
        <button
          type="button"
          class="pager-step is-next"
          :disabled="currentPage >= pageCount"
          :aria-label="t('table.next')"
          @click="goToPage(currentPage + 1)"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>
      <div class="pager-info">
        <span class="range">{{ t('table.range', range) }}</span>
        <label class="control">
          {{ t('table.perPage') }}
          <select v-model.number="perPage">
            <option v-for="n in PAGE_SIZES" :key="n" :value="n">{{ n }}</option>
          </select>
        </label>
      </div>
    </nav>

    <!-- Bottom sheets (native <dialog>: focus stays inside, Esc closes). -->
    <dialog v-if="isCompact" ref="filterSheet" class="sheet" :aria-label="t('overview.filters')" @click="onSheetClick">
      <div class="sheet-body">
        <header class="sheet-head">
          <h2>{{ t('overview.filters') }}</h2>
          <button type="button" class="sheet-close" :aria-label="t('overview.close')" @click="closeSheet(filterSheet)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>
        <div class="sheet-scroll">
          <fieldset v-for="group in filterGroups" :key="group.key" class="seg-group">
            <legend>{{ group.label }}</legend>
            <div class="seg" :style="{ '--cols': group.cols }">
              <button
                v-for="opt in group.options"
                :key="String(opt.value)"
                type="button"
                class="seg-opt"
                :class="{ on: filters[group.key] === opt.value }"
                :aria-pressed="filters[group.key] === opt.value"
                @click="filters[group.key] = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </fieldset>
          <label class="sheet-field">
            <span class="seg-legend">{{ t('overview.author') }}</span>
            <input v-model="filters.author" type="search" spellcheck="false">
          </label>
          <label v-if="isUserLoggedIn" class="sheet-switch">
            {{ t('overview.unsolvedOnly') }}
            <input v-model="filters.unsolved" type="checkbox" role="switch">
          </label>
        </div>
        <footer class="sheet-foot">
          <button type="button" class="sheet-secondary" :disabled="!hasFilters" @click="resetFilters">{{ t('overview.resetShort') }}</button>
          <button type="button" class="sheet-primary" @click="closeSheet(filterSheet)">
            {{ loading ? t('overview.loading') : t('overview.showResults', { n: total }, total) }}
          </button>
        </footer>
      </div>
    </dialog>

    <dialog v-if="isCompact" ref="sortSheet" class="sheet" :aria-label="t('overview.sortBy')" @click="onSheetClick">
      <div class="sheet-body">
        <header class="sheet-head">
          <h2>{{ t('overview.sortBy') }}</h2>
          <button type="button" class="sheet-close" :aria-label="t('overview.close')" @click="closeSheet(sortSheet)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>
        <div class="sheet-scroll sort-list" role="radiogroup" :aria-label="t('overview.sortBy')">
          <template v-for="(group, i) in sortGroups" :key="i">
            <p v-if="group.label" class="sort-group">{{ group.label }}</p>
            <label v-for="opt in group.options" :key="opt.id" class="sort-row" :class="{ on: opt.id === currentPreset }">
              <span>{{ opt.label }}</span>
              <input type="radio" :name="`sort-${type}`" :checked="opt.id === currentPreset" @change="pickSort(opt)">
            </label>
          </template>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup>
// Shared table for the nonogram, linelog and logical overview pages. The
// server filters, sorts and paginates (GET /puzzles?page=...); this page
// only holds the controls: name search, filters (size, colours, difficulty,
// rating, author, unsolved only), sortable columns, page size (remembered
// per browser), "x–y of n" and jump to page.
//
// Search, filters, sorting and page live in the URL (../puzzles/listQuery.mjs),
// so a list can be shared and Back returns to it. Puzzle links carry the
// filters, so "next puzzle" on the puzzle page continues in this list.

import { ref, reactive, computed, watch, onActivated, onDeactivated, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { localName } from '@/puzzles/puzzleName'
import { storeToRefs } from 'pinia'
import { useMainStore } from '@/store/store'
import { settingsOf } from '@/settings/account'
import { usePuzzleList } from '@/puzzles/usePuzzleList'
import { formatTime } from '@/puzzles/engine/progress'
import { scoreTier, shortScore } from '@/puzzles/score/scoreTier'
import { SCORED_TYPES } from '@shared/puzzles/difficultyScore.js'
import {
  SIZES, COLORS, DIFFICULTIES, RATINGS, MOSAICS, emptyFilters, readListQuery, toRouteQuery, toApiParams, sameQuery
} from '@/puzzles/listQuery'

const props = defineProps({
  type: { type: String, required: true },
  title: { type: String, required: true },
  showSize: { type: Boolean, default: false }
})
// Only nonograms and linelogs can be mosaics (shared/puzzles/tiles.js).
const hasMosaics = computed(() => props.type === 'nonogram' || props.type === 'linelog')
// All but logicals have the open-ended difficulty score (shared/puzzles/difficultyScore.js).
const hasScore = computed(() => SCORED_TYPES.includes(props.type))

// 3D nonograms have a depth too.
const sizeText = row => [row.width, row.height, row.depth].filter(Boolean).join('×')

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const mainStore = useMainStore()
const { isUserLoggedIn } = storeToRefs(mainStore)
// "Gelöste Rätsel ausblenden" (Settings): unsolved only by default.
const listOpts = () => ({ hideSolved: Boolean(isUserLoggedIn.value && settingsOf(mainStore.user).preferences.hideSolved) })

const PAGE_SIZES = [10, 25, 50, 100]
const PAGE_SIZE_KEY = 'logivilia:pageSize'
const TEXT_DELAY_MS = 300
const jumpId = `jump-${props.type}`

function storedPageSize () {
  try {
    const n = Number(localStorage.getItem(PAGE_SIZE_KEY))
    if (PAGE_SIZES.includes(n)) return n
  } catch { /* storage unavailable */ }
  return 10
}

const initial = readListQuery(route.query, listOpts())
const search = ref(initial.q)
const filters = reactive({ ...initial.filters })
const currentPage = ref(initial.page)
const perPage = ref(storedPageSize())
const sort = ref({ ...initial.sort })
const jumpTo = ref(null)
// The sort the table shows its arrow for. Oruga reads it when the table is
// created and re-sorts (back to page 1) whenever the prop changes, so it is
// set only together with tableKey, which recreates the table: at the start
// and when the sort comes from the URL (Back/Forward).
const tableKey = ref(0)
const sortArrow = s => (s.field ? [s.field, s.order] : undefined)
const tableSort = ref(sortArrow(initial.sort))

// Typed text reaches the server (and the URL) only after a short pause.
const debounced = reactive({ q: initial.q, author: initial.filters.author })
let textTimer = null
watch([search, () => filters.author], ([q, author]) => {
  clearTimeout(textTimer)
  textTimer = setTimeout(() => {
    debounced.q = q.trim()
    debounced.author = author.trim()
  }, TEXT_DELAY_MS)
})

// Search, filters and sort as they go to the server and into the URL. The
// page is kept apart: the filter watcher below must not see page changes.
const listState = computed(() => ({
  q: debounced.q,
  filters: { ...filters, author: debounced.author },
  sort: sort.value
}))
const apiParams = computed(() => toApiParams(listState.value, isUserLoggedIn.value))
// Only the filters (a new sort resets the page in onSort).
const filterParams = computed(() => {
  const params = { ...apiParams.value }
  delete params.sort
  delete params.order
  return params
})

const query = computed(() => ({
  ...apiParams.value,
  page: currentPage.value,
  perPage: perPage.value
}))

const { rows, total, loading, failed } = usePuzzleList(props.type, query)

// Links to a puzzle carry the list's filters and sort (not the page).
const linkQuery = computed(() => toRouteQuery({ ...listState.value, page: 1 }, { withPage: false, ...listOpts() }))

const hasFilters = computed(() => Object.entries(filters).some(([key, value]) => value !== emptyFilters(listOpts())[key]))

function resetFilters () {
  Object.assign(filters, emptyFilters(listOpts()))
}

function onSort (column, direction) {
  // Oruga also reports the initial sort from the URL; that is no change.
  if (sort.value.field === column.field && sort.value.order === direction) return
  sort.value = { field: column.field, order: direction }
  currentPage.value = 1
}

// --- Phone / tablet ----------------------------------------------------------
// Below this width Oruga shows cards, and the page swaps the filter row for
// a Filter and a Sort button (bottom sheets) and Oruga's page buttons for
// its own "‹ Seite n von m ›" row.
const COMPACT_WIDTH = '1023px'
const compactQuery = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia(`(max-width: ${COMPACT_WIDTH})`)
  : null
const isCompact = ref(Boolean(compactQuery?.matches))
const onCompactChange = (e) => { isCompact.value = e.matches }
compactQuery?.addEventListener('change', onCompactChange)

const filterSheet = ref(null)
const sortSheet = ref(null)

function openSheet (sheet) {
  if (sheet && !sheet.open) sheet.showModal()
}
function closeSheet (sheet) {
  if (sheet?.open) sheet.close()
}
// A tap on the dimmed backdrop (the <dialog> itself, outside its body).
function onSheetClick (event) {
  if (event.target === event.currentTarget) closeSheet(event.currentTarget)
}
// Sheets must not stay open on a wider screen or another page.
watch(isCompact, (compact) => {
  if (!compact) { closeSheet(filterSheet.value); closeSheet(sortSheet.value) }
})
onDeactivated(() => { closeSheet(filterSheet.value); closeSheet(sortSheet.value) })
onBeforeUnmount(() => compactQuery?.removeEventListener('change', onCompactChange))

const anyOption = () => ({ value: '', label: t('overview.any') })
const filterGroups = computed(() => [
  ...(props.showSize
    ? [
        { key: 'size', label: t('overview.size'), cols: 3, options: [anyOption(), ...SIZES.map(s => ({ value: s.value, label: s.label }))] },
        { key: 'colors', label: t('overview.colors'), cols: 5, options: [anyOption(), ...COLORS.map(c => ({ value: c, label: c === 4 ? '4+' : String(c) }))] }
      ]
    : []),
  { key: 'difficulty', label: t('overview.difficulty'), cols: 6, options: [anyOption(), ...DIFFICULTIES.map(d => ({ value: d, label: String(d) }))] },
  { key: 'rating', label: t('overview.rating'), cols: 4, options: [anyOption(), ...RATINGS.map(r => ({ value: r, label: t('overview.atLeastStarsShort', { n: r }) }))] },
  ...(hasMosaics.value
    ? [{ key: 'mosaic', label: t('mosaic.tag'), cols: 3, options: [anyOption(), ...MOSAICS.map(m => ({ value: m, label: t(`overview.mosaic.${m}`) }))] }]
    : [])
])

// The active filters (those that differ from the default) as chips.
const chips = computed(() => {
  const defaults = emptyFilters(listOpts())
  const list = []
  if (filters.size !== defaults.size) {
    const size = SIZES.find(s => s.value === filters.size)
    list.push({ key: 'size', label: `${t('overview.size')} ${size ? size.label : filters.size}` })
  }
  if (filters.colors !== defaults.colors) list.push({ key: 'colors', label: `${t('overview.colors')} ${filters.colors === 4 ? '4+' : filters.colors}` })
  if (filters.difficulty !== defaults.difficulty) list.push({ key: 'difficulty', label: `${t('overview.difficulty')} ${filters.difficulty}` })
  if (filters.rating !== defaults.rating) list.push({ key: 'rating', label: t('overview.atLeastStars', { n: filters.rating }) })
  if (filters.mosaic !== defaults.mosaic) list.push({ key: 'mosaic', label: t(`overview.mosaic.${filters.mosaic}`) })
  if (debounced.author) list.push({ key: 'author', label: `${t('overview.author')}: ${debounced.author}` })
  if (isUserLoggedIn.value && filters.unsolved !== defaults.unsolved) {
    list.push({ key: 'unsolved', label: filters.unsolved ? t('overview.unsolvedOnly') : t('overview.withSolved') })
  }
  return list
})

function clearFilter (key) {
  filters[key] = emptyFilters(listOpts())[key]
}

// Sorting on a phone: plain choices instead of column + direction.
const sortGroups = computed(() => {
  const o = (field, order, label) => ({ id: `${field || ''}:${order}`, field, order, label })
  return [
    { label: '', options: [o(null, 'asc', t('overview.sorts.default'))] },
    { label: t('overview.date'), options: [o('date', 'desc', t('overview.sorts.newest')), o('date', 'asc', t('overview.sorts.oldest'))] },
    { label: t('overview.name'), options: [o('name', 'asc', t('overview.sorts.nameAsc')), o('name', 'desc', t('overview.sorts.nameDesc'))] },
    {
      label: t('overview.difficulty'),
      options: [
        o('difficulty', 'asc', t('overview.sorts.easiest')),
        o('difficulty', 'desc', t('overview.sorts.hardest')),
        ...(hasScore.value ? [o('score', 'desc', t('overview.sorts.highestScore'))] : [])
      ]
    },
    ...(props.showSize
      ? [{
          label: t('overview.sortGroups.size'),
          options: [
            o('width', 'asc', t('overview.sorts.smallest')),
            o('width', 'desc', t('overview.sorts.largest')),
            o('numColor', 'asc', t('overview.sorts.fewestColors')),
            o('numColor', 'desc', t('overview.sorts.mostColors'))
          ]
        }]
      : []),
    {
      label: t('overview.sortGroups.other'),
      options: [
        o('avgRating', 'desc', t('overview.sorts.bestRated')),
        o('avgSeconds', 'asc', t('overview.sorts.fastest')),
        o('avgSeconds', 'desc', t('overview.sorts.slowest')),
        ...(isUserLoggedIn.value ? [o('solved', 'asc', t('overview.sorts.unsolvedFirst'))] : [])
      ]
    }
  ]
})

const currentPreset = computed(() => (sort.value.field ? `${sort.value.field}:${sort.value.order}` : ':asc'))

// The sort button's text; a sort set on the desktop table (e.g. by height)
// that has no preset reads "Höhe ↑".
const COLUMN_LABELS = { width: 'size', height: 'height', numColor: 'colors', avgRating: 'rating', avgSeconds: 'avgTime', solved: 'status' }
const sortLabel = computed(() => {
  for (const group of sortGroups.value) {
    const hit = group.options.find(opt => opt.id === currentPreset.value)
    if (hit) return hit.label
  }
  const field = sort.value.field
  return `${t(`overview.${COLUMN_LABELS[field] || field}`)} ${sort.value.order === 'desc' ? '↓' : '↑'}`
})

// The pager sits below the list: after a page change, show the new page
// from its top (the title, so search and filters are in view too).
const titleEl = ref(null)
function goToPage (page) {
  currentPage.value = Math.min(Math.max(page, 1), pageCount.value)
  titleEl.value?.scrollIntoView({ block: 'start' })
}

function pickSort (opt) {
  const next = { field: opt.field, order: opt.order }
  if (next.field !== sort.value.field || next.order !== sort.value.order) {
    sort.value = next
    // The table (cards) gets the new sort too, for when the screen widens.
    tableSort.value = sortArrow(next)
    tableKey.value++
    currentPage.value = 1
  }
  closeSheet(sortSheet.value)
}

// Phone view: only the name cell shows; it carries the other columns' data.
const NAME = { class: 'col-name' }
const EXTRA = { class: 'col-extra' }
const STATUS = { class: 'col-status' }
const scoreTitle = score => `${t('overview.score')}: ${Number(score).toLocaleString(locale.value)}`
const avgTimeTitle = row => t('overview.avgTimeTitle', { n: row.timeCount }, row.timeCount)
const ratingText = avg => avg.toLocaleString(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const shortDate = date => new Date(date).toLocaleDateString(locale.value, { day: '2-digit', month: '2-digit', year: '2-digit' })

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / perPage.value)))

const range = computed(() => {
  const from = total.value ? (currentPage.value - 1) * perPage.value + 1 : 0
  return { from, to: Math.min(total.value, currentPage.value * perPage.value), total: total.value }
})

function jump () {
  const page = Math.round(Number(jumpTo.value))
  if (!page) return
  currentPage.value = Math.min(Math.max(page, 1), pageCount.value)
  jumpTo.value = null
}

// New filters start again on page 1 (page and size changes are not
// filters). 'sync', so the list loads once with page 1, not first with the
// old page.
watch(filterParams, () => { currentPage.value = 1 }, { deep: true, flush: 'sync' })
watch(perPage, (n) => {
  currentPage.value = 1
  try { localStorage.setItem(PAGE_SIZE_KEY, String(n)) } catch { /* ignore */ }
})
watch(pageCount, (n) => { if (!loading.value && currentPage.value > n) currentPage.value = n })

// --- URL sync --------------------------------------------------------------
// The overview stays alive (<keep-alive> in App.vue) while a puzzle is open;
// `route` then is the puzzle's, so the sync only runs while this page shows.
const ownPath = route.path
let active = true
onActivated(() => { active = true; applyUrl(route.query) })
onDeactivated(() => { active = false })
const onOwnPage = () => active && route.path === ownPath

const urlQuery = computed(() => toRouteQuery({ ...listState.value, page: currentPage.value }, listOpts()))

watch(urlQuery, (wanted) => {
  if (!onOwnPage() || sameQuery(wanted, route.query)) return
  router.replace({ query: wanted, hash: route.hash })
}, { immediate: true })

// Back/Forward, a link with other filters, or the home page's ?search=.
function applyUrl (routeQuery) {
  if (sameQuery(toRouteQuery(readListQuery(routeQuery, listOpts()), listOpts()), urlQuery.value)) return
  const next = readListQuery(routeQuery, listOpts())
  clearTimeout(textTimer)
  search.value = next.q
  debounced.q = next.q
  debounced.author = next.filters.author
  Object.assign(filters, next.filters)
  if (next.sort.field !== sort.value.field || next.sort.order !== sort.value.order) {
    sort.value = next.sort
    tableSort.value = sortArrow(next.sort)
    tableKey.value++
  }
  // After the filters: their watcher has just reset the page to 1.
  currentPage.value = next.page
}
watch(() => route.query, (routeQuery) => { if (onOwnPage()) applyUrl(routeQuery) })
</script>

<style lang="scss" scoped>
.overviewPage {
  padding: 28px 24px 32px;
}

.tableTitle {
  margin: 0 0 14px;
  scroll-margin-top: 80px; // below the fixed site header
}

// In the filter row, pushed to the right and as tall as the other boxes.
.overview-search {
  order: 99;
  flex: 0 1 320px;
  margin: 0 0 0 auto;
  height: 2.2em;
  padding: 0 10px 0 34px;
  background-position: 9px center;
  background-size: 18px;
  font: inherit;
}

.overview-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px 16px;
  margin-bottom: 18px;
  font-size: 0.9rem;
  color: var(--lv-muted, #4b5563);

  .filter {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin: 0;
  }

  .filter-check {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    height: 2.2em;
    cursor: pointer;
  }

  select, .author-input {
    height: 2.2em;
    margin: 0;
    padding: 0 6px;
    border: 1px solid var(--lv-border, #dbdbdb);
    border-radius: 6px;
    background: var(--lv-surface, #ffffff);
    font: inherit;
  }

  .author-input {
    width: 9em;
  }

  .button {
    height: 2.2em;
  }
}

// Keep the old rows visible while the next page loads, just dimmed.
.is-stale :deep(tbody) {
  opacity: 0.55;
  transition: opacity 0.15s;
}

.overview-empty {
  padding: 24px 0;
  text-align: center;
  color: var(--lv-muted, #6b7280);
}

// Page size, range and page buttons below the table.
:deep(.o-table__pagination) {
  margin-top: 20px;
}

// Colour swatches (the paint colours of a nonogram / linelog).
.score-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.size-cell {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

:deep(th) {
  white-space: nowrap;
}

.score-number,
.avg-time {
  font-variant-numeric: tabular-nums;
}

.muted-dash {
  color: var(--lv-muted, #6b7280);
}

// Score tiers, from green (very easy) to deep red (extreme).
.tier {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;

  &.tier-0 { background: #e3f4ea; color: #17663a; }
  &.tier-1 { background: #eaf3d6; color: #4a6614; }
  &.tier-2 { background: #fdf3d3; color: #7a5a00; }
  &.tier-3 { background: #fde6d4; color: #8a3d0a; }
  &.tier-4 { background: #fbdada; color: #8f1d1d; }
  &.tier-5 { background: #5b1a1a; color: #ffffff; }
}

.color-count {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.swatches {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 3px;
}

.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
}

.mosaic-badge {
  display: inline-block;
  flex-shrink: 0;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--lv-accent-soft, #ede9fe);
  color: #5b21b6;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.5;
  vertical-align: middle;
}

// --- Phone: two-line cards ---------------------------------------------------
.mobile-only {
  display: none;
}

.pips {
  display: inline-flex;
  gap: 2px;
}

.pip {
  width: 6px;
  height: 10px;
  border-radius: 2px;
  background: var(--lv-border-strong, #c9c9d4);

  &.on {
    background: var(--lv-accent-text, #7957d5);
  }
}

:deep(.o-table__root--mobile) {
  // The header row is empty on cards (sorting is the Sort button).
  thead {
    display: none;
  }

  // One compact card per puzzle.
  tr {
    margin-bottom: 8px;
    border: 1px solid var(--lv-border, #e5e7eb);
    border-radius: 8px;
    background: var(--lv-surface, #ffffff);
    overflow: hidden;
  }

  tr td.o-table__td.col-name {
    padding: 10px 12px;
    border: 0;
    background: transparent;
  }

  .mobile-only {
    display: flex;
  }

  .name-cell {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 100%;
    min-width: 0;
    text-align: left;
  }

  // Line 1: name, status on the right.
  .name-line {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  .name-line .navLink {
    flex: 1 1 auto;
    min-width: 0;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  // The whole card opens the puzzle.
  tr {
    position: relative;
  }

  .name-line .navLink::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  .name-line .navLink:focus-visible {
    outline: none;
  }

  tr:has(.navLink:focus-visible) {
    outline: 2px solid var(--lv-focus, #7957d5);
    outline-offset: 2px;
  }

  .solved-badge {
    flex-shrink: 0;
    align-items: center;
    gap: 4px;
    height: 22px;
    padding: 0 8px;
    border-radius: 11px;
    background: var(--lv-success-soft, #e3f4ea);
    color: var(--lv-success-text, #17663a);
    font-size: 0.75rem;
    font-weight: 600;
  }

  // Line 2: difficulty · size + colours · rating · date.
  .name-meta {
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
    font-size: 0.8rem;
    line-height: 1.2;
    color: var(--lv-muted, #6b7280);
    font-variant-numeric: tabular-nums;
  }

  .meta-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .rating ion-icon {
    color: #f2b544;
    font-size: 0.95em;
  }

  .date {
    margin-left: auto;
  }

  .name-line .navLink {
    font-size: 1rem;
  }

  // The name cell needs no "Name" label.
  td.col-name::before {
    display: none;
  }

  // (Specific enough to beat Oruga's "display: flex" for card cells.)
  tr td.o-table__td.col-status,
  tr td.o-table__td.col-extra {
    display: none;
  }
}

.table-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  font-size: 0.9rem;
  color: var(--lv-muted, #4b5563);

  .control {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }

  select, input {
    height: 2.2em;
    margin: 0;
    padding: 0 6px;
    border: 1px solid var(--lv-border, #dbdbdb);
    border-radius: 6px;
    background: var(--lv-surface, #ffffff);
    font: inherit;
  }

  input {
    width: 5.5em;
  }

  .range {
    font-variant-numeric: tabular-nums;
  }
}

// Oruga's own sort select for cards; the Sort button replaces it.
:deep(.o-table__mobile-sort) {
  display: none;
}

// --- Phone / tablet: search, Filter / Sort buttons, chips ---------------------
.compact-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;

  .overview-search {
    order: 0;
    flex: none;
    width: 100%;
    height: 44px;
    margin: 0;
    font-size: 16px; // no zoom-in on iOS
  }
}

// Filter as wide as its text, the sort (longer labels) takes the rest.
.compact-buttons {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;

  .bar-button:first-child {
    padding: 0 16px;
  }
}

.bar-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--lv-border, #d6d6e3);
  border-radius: 10px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-heading, #262664);
  font: inherit;
  font-weight: 600;
  cursor: pointer;

  svg {
    flex-shrink: 0;
  }
}

.sort-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: #7957d5;
  color: #ffffff;
  font-size: 0.75rem;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px 0 12px;
  border: 0;
  border-radius: 16px;
  background: var(--lv-accent-soft, #efeafb);
  color: var(--lv-accent-text, #4a2fa3);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.chip-reset {
  min-height: 32px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--lv-accent-text, #5b3fc4);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}

.result-count {
  margin: 0;
  font-size: 0.875rem;
  color: var(--lv-muted, #5c5c78);
}

// --- Phone / tablet paging -------------------------------------------------
.compact-pager {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  font-size: 0.9rem;
  color: var(--lv-muted, #5c5c78);

  select {
    height: 32px;
    margin: 0;
    padding: 0 6px;
    border: 1px solid var(--lv-border, #d6d6e3);
    border-radius: 6px;
    background: var(--lv-surface, #ffffff);
    color: var(--lv-text, #262664);
    font: inherit;
  }
}

.pager-row {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  gap: 8px;
}

.pager-step, .pager-page {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  margin: 0;
  border: 1px solid var(--lv-border, #d6d6e3);
  border-radius: 10px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-heading, #262664);
}

.pager-step {
  padding: 0;
  cursor: pointer;

  &.is-next:not(:disabled) {
    border-color: #7957d5;
    background: #7957d5;
    color: #ffffff;
  }

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
}

.pager-page {
  gap: 6px;
  font-weight: 600;

  select {
    font-weight: 600;
  }
}

.pager-of {
  font-weight: 400;
  color: var(--lv-muted, #5c5c78);
}

.pager-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  .range {
    font-variant-numeric: tabular-nums;
  }

  .control {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
}

// --- Bottom sheets -----------------------------------------------------------
.sheet {
  width: 100%;
  max-width: 560px;
  max-height: 90dvh;
  margin: auto auto 0;
  padding: 0;
  border: 0;
  border-radius: 18px 18px 0 0;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #262664);
  box-shadow: 0 -8px 30px rgba(20, 20, 50, 0.18);

  &::backdrop {
    background: rgba(20, 20, 50, 0.45);
  }

  &[open] {
    animation: sheet-in 0.18s ease-out;
  }
}

@keyframes sheet-in {
  from { transform: translateY(40px); opacity: 0; }
  to { transform: none; opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .sheet[open] { animation: none; }
}

.sheet-body {
  display: flex;
  flex-direction: column;
  max-height: 90dvh;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 8px 20px;
  border-bottom: 1px solid var(--lv-border-soft, #ececf3);

  h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--lv-heading, #262664);
  }
}

.sheet-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}

.sheet-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.seg-group {
  margin: 0;
  padding: 0;
  border: 0;

  legend {
    margin-bottom: 8px;
  }
}

.seg-group legend, .seg-legend {
  padding: 0;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lv-muted, #5c5c78);
}

.seg {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 6px;
}

.seg-opt {
  height: 40px;
  padding: 0 4px;
  border: 1px solid var(--lv-border, #d6d6e3);
  border-radius: 8px;
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #262664);
  font: inherit;
  font-weight: 600;
  cursor: pointer;

  &.on {
    border-color: #7957d5;
    background: #7957d5;
    color: #ffffff;
  }
}

.sheet-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;

  input {
    height: 44px;
    padding: 0 12px;
    border: 1px solid var(--lv-border, #d6d6e3);
    border-radius: 10px;
    background: var(--lv-surface, #ffffff);
    color: var(--lv-text, #262664);
    font: inherit;
    font-size: 16px;
  }
}

.sheet-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  margin: 0;
  font-weight: 600;
  cursor: pointer;

  input {
    width: 22px;
    height: 22px;
    margin: 0;
    accent-color: #7957d5;
  }
}

.sheet-foot {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: 10px;
  padding: 12px 20px calc(16px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--lv-border-soft, #ececf3);

  button {
    height: 48px;
    border-radius: 10px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
}

.sheet-secondary {
  border: 1px solid var(--lv-border, #d6d6e3);
  background: var(--lv-surface, #ffffff);
  color: var(--lv-text, #262664);

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
}

.sheet-primary {
  border: 0;
  background: #7957d5;
  color: #ffffff;
}

.sort-list {
  gap: 0;
  padding: 0 0 calc(16px + env(safe-area-inset-bottom));
}

.sort-group {
  margin: 0;
  padding: 14px 20px 6px;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lv-muted, #5c5c78);
}

.sort-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  margin: 0;
  padding: 0 20px;
  border-bottom: 1px solid var(--lv-border-soft, #f0f0f5);
  cursor: pointer;

  &.on {
    background: var(--lv-accent-soft, #f6f3fe);
    color: var(--lv-accent-text, #5b3fc4);
    font-weight: 600;
  }

  input {
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: #7957d5;
  }
}

@media (max-width: 600px) {
  .overviewPage {
    padding: 20px 12px;
  }
}
</style>

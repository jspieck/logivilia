<template>
  <div class="public-profile">
    <!-- Created puzzles first (owner decision in the plan) -->
    <section class="ua-card" data-testid="public-puzzles">
      <div class="card-head">
        <div>
          <h2>{{ t('userArea.public.puzzlesBy', { name: user.username }) }}</h2>
          <span v-if="puzzles.total" class="ua-muted sub">{{ puzzlesLine }}</span>
        </div>
        <div v-if="puzzles.total > 1" class="sorts" role="group" :aria-label="t('userArea.public.sortLabel')">
          <button
            v-for="s in SORTS" :key="s" type="button" class="sort-pill"
            :aria-pressed="sort === s ? 'true' : 'false'" @click="sort = s"
          >{{ t(`userArea.public.sorts.${s}`) }}</button>
        </div>
      </div>
      <p v-if="!puzzles.total" class="ua-muted empty">{{ t('userArea.public.noPuzzles', { name: user.username }) }}</p>
      <div v-else class="puzzle-grid">
        <router-link v-for="p in shownPuzzles" :key="p.id" :to="puzzleLink(p)" class="puzzle-card">
          <PuzzleThumb :puzzle="p" />
          <span v-if="p.solvedByViewer" class="solved-badge">✓ {{ t('userArea.public.solvedBadge') }}</span>
          <div class="puzzle-info">
            <div class="puzzle-name">{{ puzzleName(p) }}</div>
            <div class="ua-muted puzzle-meta">{{ typeAndSize(p, ' · ') }}</div>
            <div class="puzzle-score">
              <span v-if="p.rating.average != null">{{ `★ ${decimal(p.rating.average, locale)} · ` }}</span>
              <span class="ua-muted">{{ t('userArea.public.timesSolved', { n: integer(p.solves) }, p.solves) }}</span>
            </div>
          </div>
        </router-link>
      </div>
      <button v-if="puzzles.total > PREVIEW" type="button" class="link-btn" @click="showAll = !showAll">
        {{ showAll ? t('userArea.public.showLess') : t('userArea.public.showAll', { n: puzzles.total }) }}
      </button>
    </section>

    <div class="pp-columns">
      <div class="main-col">
        <CompareCard v-if="canCompare" :user-id="user.id" />

        <section v-if="user.bio || user.favoriteType" class="ua-card">
          <h2>{{ t('userArea.public.about', { name: user.username }) }}</h2>
          <p v-if="user.bio" class="bio">{{ user.bio }}</p>
          <p v-if="user.favoriteType" class="ua-muted favourite">
            {{ t('userArea.public.favourite', { type: t(`userArea.typePlural.${user.favoriteType}`) }) }}
          </p>
        </section>

        <section v-if="user.recentSolves" class="ua-card" data-testid="recent-solves">
          <h2>{{ t('userArea.public.recent') }}</h2>
          <p v-if="!user.recentSolves.length" class="ua-muted empty">{{ t('userArea.public.noSolves') }}</p>
          <ul v-else class="rows">
            <li v-for="s in user.recentSolves" :key="s.puzzle.id + ':' + s.solvedAt">
              <span>
                <span class="type-dot" :style="{ background: typeColor(s.puzzle.type) }"></span>
                <router-link :to="puzzleLink(s.puzzle)" class="row-name">{{ puzzleName(s.puzzle) }}</router-link>
                <span class="ua-muted">{{ ` · ${typeAndSize(s.puzzle, ' ')}` }}</span>
              </span>
              <span class="ua-muted nowrap">
                {{ s.bestSeconds ? `${clock(s.bestSeconds)} · ${relativeTime(s.solvedAt, locale)}` : relativeTime(s.solvedAt, locale) }}
              </span>
            </li>
          </ul>
        </section>

        <section class="ua-card">
          <h2>{{ t('userArea.public.comments') }}</h2>
          <p v-if="!user.comments || !user.comments.length" class="ua-muted empty">{{ t('userArea.public.noComments') }}</p>
          <ul v-else class="rows comments">
            <li v-for="c in user.comments" :key="c.id">
              <div class="ua-muted comment-meta">
                <i18n-t keypath="userArea.public.commentOn" scope="global">
                  <template #puzzle><router-link :to="`${puzzleLink(c.puzzle)}#comment-area`" class="comment-puzzle">{{ puzzleName(c.puzzle) }}</router-link></template>
                </i18n-t>
                · {{ relativeTime(c.date, locale) }} · ▲ {{ c.upvotes }}
              </div>
              <div class="comment-text">„{{ c.text }}“</div>
            </li>
          </ul>
        </section>
      </div>

      <aside class="side-col">
        <section class="ua-card" data-testid="vitrine">
          <h2>{{ t('userArea.achievements.showcase') }}</h2>
          <p v-if="!vitrine.pinned.length" class="ua-muted empty">{{ t('userArea.public.noShowcase') }}</p>
          <div v-else class="showcase">
            <div v-for="item in vitrine.pinned" :key="item.key" class="showcase-item">
              <span class="ua-medal is-medium" :class="`ua-tier-${item.tier}`" aria-hidden="true">{{ medalGlyph(item) }}</span>
              <div>
                <div class="showcase-name">
                  {{ text.name(item.key) }}
                  <span class="tier-name" :class="`ua-tier-${item.tier}`">· {{ text.tierName(item.tier) }}</span>
                </div>
                <div class="ua-muted showcase-desc">{{ showcaseDesc(item) }}</div>
              </div>
            </div>
          </div>
          <div class="ua-muted tier-summary">{{ tierSummary }}</div>
        </section>

        <section class="ua-card">
          <h2>{{ t('userArea.public.solved') }}</h2>
          <div class="solved-bars">
            <div v-for="type in PUZZLE_TYPES" :key="type">
              <div class="solved-row"><strong>{{ t(`userArea.typePlural.${type}`) }}</strong><span>{{ integer(solved[type]) }}</span></div>
              <div class="solved-track"><div class="solved-fill" :style="{ width: solvedShare(type), background: typeColor(type) }"></div></div>
            </div>
          </div>
        </section>

        <section v-if="user.ranks" class="ua-card" data-testid="ranks">
          <h2>{{ t('userArea.public.leaderboard') }}</h2>
          <div class="ranks">
            <div v-for="type in PUZZLE_TYPES" :key="type">
              <div class="rank-value">{{ user.ranks[type] ? `#${user.ranks[type].rank}` : '–' }}</div>
              <div class="ua-muted rank-label">{{ t(`userArea.typePlural.${type}`) }}</div>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup>
// The public profile (design: Public artboard), the '' tab for visitors and
// for the owner's "Öffentliches Profil ansehen". Everything comes with
// GET /users/:id (backend ProfileController.show), which already leaves out
// what the privacy flags hide (recentSolves / ranks are null then). "Du vs."
// loads separately for logged-in visitors (CompareCard).
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMainStore } from '@/store/store'
import { PUZZLE_TYPES, typeColor } from '@/puzzles/typeColors'
import { usePuzzleName } from '@/puzzles/puzzleName'
import { useUserArea } from './userArea'
import { useAchievementText, achievementByKey, percentText, RARE_PERCENT } from './achievementText'
import { clock, puzzleSize, puzzleLink, relativeTime, decimal, integer as formatInteger } from './format'
import PuzzleThumb from './PuzzleThumb.vue'
import CompareCard from './CompareCard.vue'

const { t, locale } = useI18n()
const store = useMainStore()
const puzzleName = usePuzzleName()
const text = useAchievementText()
const { user, isOwner } = useUserArea()

const integer = n => formatInteger(n, locale.value)
/** "Nonogramm · 15×15" / "Logikrätsel ★★★" – the type, then the size if known. */
const typeAndSize = (p, separator) => [t(`puzzleTypes.${p.type}`), puzzleSize(p)].filter(Boolean).join(separator)

const SORTS = ['popular', 'new', 'rating']
const PREVIEW = 6
const sort = ref('popular')
const showAll = ref(false)

const puzzles = computed(() => user.value.puzzles || { total: 0, items: [], solves: 0, ratingAverage: null, solvedByViewer: null })

const sortedPuzzles = computed(() => {
  const list = [...puzzles.value.items]
  const newer = (a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : b.id - a.id)
  if (sort.value === 'new') return list.sort(newer)
  if (sort.value === 'rating') {
    return list.sort((a, b) => (b.rating.average ?? -1) - (a.rating.average ?? -1) || b.rating.count - a.rating.count || newer(a, b))
  }
  return list.sort((a, b) => b.solves - a.solves || newer(a, b))
})
const shownPuzzles = computed(() => (showAll.value ? sortedPuzzles.value : sortedPuzzles.value.slice(0, PREVIEW)))

const puzzlesLine = computed(() => {
  const p = puzzles.value
  const parts = [t('userArea.public.published', { n: integer(p.total) }, p.total)]
  if (p.ratingAverage != null) parts.push(t('userArea.public.ratingAverage', { rating: decimal(p.ratingAverage, locale.value) }))
  if (p.solvedByViewer != null) parts.push(t('userArea.public.youSolved', { n: p.solvedByViewer }, p.solvedByViewer))
  return parts.join(' · ')
})

// Logged-in visitors, while the player shows their statistics; not in the
// owner's own preview.
const canCompare = computed(() => store.isUserLoggedIn && !isOwner.value && user.value.visible?.stats)

const vitrine = computed(() => user.value.vitrine || { pinned: [], earned: 0, total: 42, counts: [0, 0, 0] })
const tierSummary = computed(() => {
  const v = vitrine.value
  const parts = [t('userArea.public.tiersOf', { earned: v.earned, total: v.total })]
  for (const tier of [3, 2, 1]) {
    if (v.counts[tier - 1]) parts.push(`${v.counts[tier - 1]} × ${text.tierName(tier)}`)
  }
  return parts.join(' · ')
})

/** In the medal: the reached goal ("100", "1:00", "20²"). */
function medalGlyph (item) {
  const def = achievementByKey(item.key)
  return def ? text.glyph(def, { value: def.goals[item.tier - 1], tier: item.tier }) : ''
}

/** "Selten · 3 % der Spieler", else what the tier stands for ("100 gelöst"). */
function showcaseDesc (item) {
  const def = achievementByKey(item.key)
  if (item.share != null && item.share < RARE_PERCENT) {
    return `${t('userArea.achievements.rare')} · ${t('userArea.achievements.ofPlayers', { share: percentText(item.share, locale.value) })}`
  }
  return def ? text.goalText(def, item.tier - 1) : ''
}

const solved = computed(() => user.value.stats?.solved || {})
const solvedMax = computed(() => Math.max(1, ...PUZZLE_TYPES.map(type => solved.value[type] || 0)))
const solvedShare = type => `${Math.round(((solved.value[type] || 0) / solvedMax.value) * 100)}%`
</script>

<style lang="scss" scoped>
.public-profile { display: flex; flex-direction: column; gap: 24px; }

.ua-card > h2 { margin-bottom: 14px; }

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;

  h2 { margin: 0; font-size: 22px; font-weight: 800; color: var(--lv-heading, #262664); }
  .sub { font-size: 14px; }
}

.sorts { display: flex; gap: 6px; flex-wrap: wrap; }

.sort-pill {
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  min-height: 40px;
  padding: 8px 14px;
  border-radius: 999px;
  cursor: pointer;
  border: 1px solid var(--lv-border-strong, #d6d1ea);
  background: var(--lv-surface, #ffffff);
  color: var(--lv-heading, #262664);

  &[aria-pressed='true'] {
    border-color: var(--lv-heading, #262664);
    background: var(--lv-heading, #262664);
    color: var(--lv-surface, #ffffff);
  }
}

.empty { margin: 0; font-size: 15px; }

.puzzle-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 14px;
}

.puzzle-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--lv-border, #e6e3f2);
  border-radius: 12px;
  overflow: hidden;
  text-decoration: none;
  color: var(--lv-heading, #262664);

  &:hover, &:focus-visible { border-color: #7957d5; color: var(--lv-heading, #262664); }
}

.solved-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 12px;
  font-weight: 700;
  background: #1f6b45;
  color: #fff;
  padding: 2px 8px;
  border-radius: 999px;
}

.puzzle-info { padding: 10px 12px; }
.puzzle-name { font-weight: 700; overflow-wrap: anywhere; }
.puzzle-meta { font-size: 13px; }
.puzzle-score { font-size: 13px; font-weight: 700; color: var(--lv-warning-text, #7a5200); margin-top: 2px; .ua-muted { font-weight: 600; } }

.link-btn {
  margin-top: 14px;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  color: var(--lv-accent-text, #7957d5);
  cursor: pointer;
  min-height: 32px;

  &:hover { text-decoration: underline; }
}

.pp-columns { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
.main-col { flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 24px; }
.side-col { flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 24px; }

.bio { margin: 0; font-size: 16px; line-height: 1.55; white-space: pre-line; overflow-wrap: anywhere; color: var(--lv-text, #262664); }
.favourite { margin: 10px 0 0; font-size: 14px; }

.rows {
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 12px;
    padding: 10px 0;
    border-top: 1px solid var(--lv-border-soft, #efedf7);
    font-size: 15px;
  }

  &.comments li { display: block; padding: 12px 0; }
}

.type-dot { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 8px; vertical-align: 1px; }
.row-name { color: var(--lv-heading, #262664); font-weight: 700; text-decoration: none; &:hover { text-decoration: underline; } }
.nowrap { white-space: nowrap; }

.comment-meta { font-size: 14px; }
.comment-puzzle { font-weight: 700; color: var(--lv-accent-text, #7957d5); }
.comment-text { font-size: 15px; margin-top: 2px; overflow-wrap: anywhere; color: var(--lv-text, #262664); }

.showcase { display: flex; flex-direction: column; gap: 12px; }
.showcase-item { display: flex; gap: 12px; align-items: center; }
.showcase-name { font-weight: 700; color: var(--lv-heading, #262664); }
.tier-name { font-size: 12px; font-weight: 700; color: var(--ua-tier-text); }
.showcase-desc { font-size: 13px; }
.tier-summary { font-size: 13px; margin-top: 14px; }

.solved-bars { display: flex; flex-direction: column; gap: 12px; }
.solved-row { display: flex; justify-content: space-between; font-size: 15px; color: var(--lv-heading, #262664); }
.solved-track { height: 8px; background: var(--lv-surface-3, #ece9f6); border-radius: 999px; overflow: hidden; margin-top: 4px; }
.solved-fill { height: 100%; }

.ranks {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  text-align: center;
  color: var(--lv-heading, #262664);

  .rank-value { font-size: 24px; font-weight: 800; }
  .rank-label { font-size: 13px; }
}

// Phones: time and date always on the second line, so the rows line up.
@media (max-width: 480px) {
  .rows li { flex-direction: column; gap: 2px; }
}
</style>

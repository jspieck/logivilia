<template>
  <svg class="path-preview" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="label">
    <!-- Nonogram: a heart, three rows painted, the rest still open -->
    <g v-if="type === 'nonogram'">
      <text v-for="(clue, c) in NONO.cols" :key="`c${c}`" class="clue" :x="NX + c * S + S / 2" :y="NY - 6" text-anchor="middle">{{ clue }}</text>
      <text v-for="(clue, r) in NONO.rows" :key="`r${r}`" class="clue" :x="NX - 6" :y="NY + r * S + S / 2 + 4" text-anchor="end">{{ clue }}</text>
      <template v-for="(row, r) in NONO.state" :key="`n${r}`">
        <rect v-for="(cell, c) in row" :key="c" :x="NX + c * S" :y="NY + r * S" :width="S" :height="S"
              :class="cell === 1 ? 'fill' : 'paper'" />
        <circle v-for="(cell, c) in row" v-show="cell === 2" :key="`d${c}`" class="dot" :cx="NX + c * S + S / 2" :cy="NY + r * S + S / 2" r="1.6" />
      </template>
      <rect class="frame" :x="NX" :y="NY" :width="5 * S" :height="5 * S" />
    </g>

    <!-- Linelog: two lines drawn, one pair still waiting -->
    <g v-else-if="type === 'linelog'">
      <template v-for="r in 5" :key="`l${r}`">
        <rect v-for="c in 5" :key="c" class="paper" :x="LX + (c - 1) * S" :y="LY + (r - 1) * S" :width="S" :height="S" />
      </template>
      <polyline v-for="(line, i) in LINE.lines" :key="`p${i}`" class="line" :points="points(line)" />
      <text v-for="(n, i) in LINE.numbers" :key="`t${i}`" class="number" :class="{ 'on-line': n.linked }"
            :x="LX + n.c * S + S / 2" :y="LY + n.r * S + S / 2 + 4" text-anchor="middle">{{ n.v }}</text>
      <rect class="frame" :x="LX" :y="LY" :width="5 * S" :height="5 * S" />
    </g>

    <!-- Logic puzzle: one block of the grid with ticks and crosses -->
    <g v-else>
      <text v-for="(h, c) in LOGIC.cols" :key="`h${c}`" class="clue" :x="GX + c * G + G / 2" :y="GY - 6" text-anchor="middle">{{ h }}</text>
      <text v-for="(h, r) in LOGIC.rows" :key="`v${r}`" class="clue" :x="GX - 6" :y="GY + r * G + G / 2 + 4" text-anchor="end">{{ h }}</text>
      <template v-for="(row, r) in LOGIC.marks" :key="`g${r}`">
        <g v-for="(mark, c) in row" :key="c">
          <rect class="paper" :x="GX + c * G" :y="GY + r * G" :width="G" :height="G" />
          <path v-if="mark === 'yes'" class="tick" :d="tick(GX + c * G, GY + r * G)" />
          <path v-else-if="mark === 'no'" class="cross" :d="cross(GX + c * G, GY + r * G)" />
        </g>
      </template>
      <rect class="frame" :x="GX" :y="GY" :width="3 * G" :height="3 * G" />
    </g>
  </svg>
</template>

<script setup>
// The /lernen card picture: a small grid of the type, half solved, drawn
// like a page of an exercise book. Never a real solution of a lesson.
defineProps({
  type: { type: String, required: true },
  label: { type: String, required: true }
})

const W = 160
const H = 120
const S = 16

// 1 = painted, 2 = dot (sure empty), 0 = open
const NX = 52
const NY = 22
const NONO = {
  cols: ['2', '4', '4', '4', '2'],
  rows: ['1 1', '5', '5', '3', '1'],
  state: [
    [2, 1, 2, 1, 2],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [2, 1, 1, 0, 0],
    [0, 0, 0, 0, 0]
  ]
}

const LX = 40
const LY = 20
const LINE = {
  lines: [
    [[0, 0], [0, 1], [0, 2]],
    [[2, 1], [3, 1], [4, 1], [4, 2]]
  ],
  numbers: [
    { c: 0, r: 0, v: 3, linked: true }, { c: 0, r: 2, v: 3, linked: true },
    { c: 2, r: 1, v: 4, linked: true }, { c: 4, r: 2, v: 4, linked: true },
    { c: 1, r: 4, v: 2 }, { c: 2, r: 4, v: 2 },
    { c: 4, r: 4, v: 1 }
  ]
}
const points = line => line.map(([c, r]) => `${LX + c * S + S / 2},${LY + r * S + S / 2}`).join(' ')

const G = 24
const GX = 58
const GY = 22
const LOGIC = {
  cols: ['1', '2', '3'],
  rows: ['A', 'B', 'C'],
  marks: [
    ['no', 'yes', 'no'],
    ['', 'no', ''],
    ['', 'no', '']
  ]
}
const tick = (x, y) => `M${x + 6} ${y + 12.5} l4 4 l8 -9`
const cross = (x, y) => `M${x + 8} ${y + 8} l8 8 M${x + 16} ${y + 8} l-8 8`
</script>

<style scoped lang="scss">
.path-preview {
  display: block;
  width: 100%;
  height: 100%;
}

.paper {
  fill: var(--lv-surface, #ffffff);
  stroke: var(--lv-border-strong, #cfcfe0);
  stroke-width: 0.75;
}

.frame {
  fill: none;
  stroke: var(--lv-heading, #262664);
  stroke-width: 1.25;
}

.fill {
  fill: var(--type, #7957d5);
  stroke: var(--lv-surface, #ffffff);
  stroke-width: 0.75;
}

.dot {
  fill: var(--lv-muted, #6b6b8a);
}

.clue {
  fill: var(--lv-muted, #6b6b8a);
  font-size: 9px;
  font-weight: 600;
}

.line {
  fill: none;
  stroke: var(--type, #f2b544);
  stroke-width: 7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.number {
  fill: var(--lv-heading, #262664);
  font-size: 10px;
  font-weight: 600;
}

.number.on-line {
  fill: var(--type-text, #262664);
}

.tick {
  fill: none;
  stroke: var(--type, #262664);
  stroke-width: 2.25;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.cross {
  fill: none;
  stroke: var(--lv-muted, #6b6b8a);
  stroke-width: 1.5;
  stroke-linecap: round;
}
</style>

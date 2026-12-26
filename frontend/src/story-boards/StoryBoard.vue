<template>
  <div class="story-board">
    <header v-if="riddle.type !== 'logical'" class="head">
      <h1>{{ riddle.name }}</h1>
      <DifficultyIndicator :difficulty="riddle.difficulty" :maxDifficulty="5" />
      <PuzzleRules :type="riddle.type" />
    </header>
    <div v-else class="rules-only"><PuzzleRules type="logical" /></div>
    <p v-if="riddle.question" class="question">{{ riddle.question }}</p>
    <component :is="BOARDS[riddle.type]" :puzzle="puzzle" :submit="submit" @solved="emit('solved')" />
  </div>
</template>

<script setup>
// One riddle of a story, set out like the site's puzzle page.
import { getPlugin } from '@shared/puzzles/index.js'
import DifficultyIndicator from '@/components/DifficultyIndicator.vue'
import PuzzleRules from '@/puzzles/PuzzleRules.vue'
import NonogramBoard from '@/puzzles/nonogram/NonogramBoard.vue'
import LinelogBoard from '@/puzzles/linelog/LinelogBoard.vue'
import LogicalBoard from '@/puzzles/logical/LogicalBoard.vue'

const props = defineProps({ riddle: { type: Object, required: true } })
const emit = defineEmits(['solved'])

const BOARDS = { nonogram: NonogramBoard, linelog: LinelogBoard, logical: LogicalBoard }
const { id, type, name, difficulty, data } = props.riddle
const plugin = getPlugin(type)
const puzzle = { ...plugin.computeClues(data), id, type, name, difficulty }
const submit = async answer => plugin.validate(data, answer)
</script>

<style lang="scss" scoped>
.story-board {
  font-size: 15px;
  line-height: 23px;
  font-family: 'Source Sans Pro', Helvetica, Arial, sans-serif;
  color: #2c3e50;
  text-align: left;

  :deep(h1), :deep(h2), :deep(h3), :deep(h4) { color: #262664; }
  :deep(button) { font-family: inherit; }
}

.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  margin-bottom: 10px;

  h1 {
    margin: 0 auto 0 0;
    font-size: 26px;
    line-height: 1.25;
    font-weight: 600;
  }
}

.rules-only {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 6px;
}

.question {
  max-width: 70ch;
  margin: 0 0 16px;
  font-size: 18px;
  line-height: 1.5;
}
</style>

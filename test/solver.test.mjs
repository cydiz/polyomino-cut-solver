import { test } from 'node:test'
import assert from 'node:assert/strict'
import { solveWithCuts, SAMPLE_BIN_4, SAMPLE_BIN_5 } from '../src/index.js'

test('SAMPLE_BIN_4 requires exactly 1 cut and leaves surplus pieces for the bin', () => {
  const noCut = solveWithCuts({ ...SAMPLE_BIN_4, maxCuts: 0 })
  assert.equal(noCut.placements.length, 0)

  const oneCut = solveWithCuts(SAMPLE_BIN_4)
  assert.equal(oneCut.cuts.length, 1)
  assert(oneCut.placements.length > 0)
  assert(oneCut.binned.length >= 1)
})

test('SAMPLE_BIN_5 (even-area parity lock on 5x5) solves in 1 cut', () => {
  const noCut = solveWithCuts({ ...SAMPLE_BIN_5, maxCuts: 0 })
  assert.equal(noCut.placements.length, 0)

  const oneCut = solveWithCuts(SAMPLE_BIN_5)
  assert.equal(oneCut.cuts.length, 1)
  assert(oneCut.placements.length > 0)
})

test('Zero-Bin (mercy) mode with blocked squares requires exact coverage', () => {
  const res = solveWithCuts({
    N: 4,
    blocked: [[0, 0], [3, 0], [0, 3], [3, 3]],
    mode: 'mercy',
    maxCuts: 1,
    pieces: [
      [[0, 0], [1, 0], [2, 0], [3, 0]],
      [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [3, 0]]
    ]
  })
  assert.equal(res.cuts.length, 1)
  assert.equal(res.binned.length, 0)
  assert.equal(res.placements.reduce((s, p) => s + p.cells.length, 0), 12)
})

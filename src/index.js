// Zero-dependency 25-bit bitmask exact-cover solver for 4x4 and 5x5 polyomino puzzles
// with 0, 1, or 2 straight-line grid cuts (supports both Cut & Bin and Zero-Bin modes).
// Live interactive web solver: https://blockpuzzle.pro/block-puzzle-torture/solver/

export function normalizeCells(cells) {
  if (!cells.length) return []
  const seen = new Set()
  const unique = []
  let minX = Infinity
  let minY = Infinity
  for (const [x, y] of cells) {
    const k = x + ',' + y
    if (seen.has(k)) continue
    seen.add(k)
    unique.push([x, y])
    if (x < minX) minX = x
    if (y < minY) minY = y
  }
  return unique
    .map(([x, y]) => [x - minX, y - minY])
    .sort(([x1, y1], [x2, y2]) => y1 - y2 || x1 - x2)
}

export function shapeKey(cells) {
  return cells.map(([x, y]) => x + ',' + y).join(';')
}

export function uniqueRotations(cells) {
  const seen = new Set()
  const list = []
  let cur = normalizeCells(cells)
  for (let r = 0; r < 4; r++) {
    const key = shapeKey(cur)
    if (!seen.has(key)) {
      seen.add(key)
      list.push(cur)
    }
    cur = normalizeCells(cur.map(([x, y]) => [-y, x]))
  }
  return list
}

export function isConnected(cells) {
  if (cells.length <= 1) return true
  const set = new Set(cells.map(([x, y]) => x + ',' + y))
  const queue = [cells[0]]
  const seen = new Set([cells[0][0] + ',' + cells[0][1]])
  let head = 0
  while (head < queue.length) {
    const [x, y] = queue[head++]
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (x + dx) + ',' + (y + dy)
      if (set.has(k) && !seen.has(k)) {
        seen.add(k)
        queue.push([x + dx, y + dy])
      }
    }
  }
  return seen.size === set.size
}

export function splitCells(cells, axis, at) {
  const idx = axis === 'x' ? 0 : 1
  const a = []
  const b = []
  for (const c of cells) {
    if (c[idx] < at) a.push(c)
    else b.push(c)
  }
  if (!a.length || !b.length) return null
  if (!isConnected(a) || !isConnected(b)) return null
  return [normalizeCells(a), normalizeCells(b)]
}

export function validCuts(cells) {
  const norm = normalizeCells(cells)
  if (norm.length <= 1) return []
  const w = Math.max(...norm.map(([x]) => x)) + 1
  const h = Math.max(...norm.map(([, y]) => y)) + 1
  const out = []
  for (let at = 1; at < w; at++) {
    const halves = splitCells(norm, 'x', at)
    if (halves) out.push({ axis: 'x', at, halves })
  }
  for (let at = 1; at < h; at++) {
    const halves = splitCells(norm, 'y', at)
    if (halves) out.push({ axis: 'y', at, halves })
  }
  return out
}

function popcount(mask) {
  let n = 0
  while (mask) {
    mask &= mask - 1
    n++
  }
  return n
}

function buildMask(N, cells, ox, oy) {
  let mask = 0
  for (const [x, y] of cells) {
    mask |= 1 << ((oy + y) * N + (ox + x))
  }
  return mask
}

export const SAMPLE_BIN_4 = {
  N: 4,
  blocked: [],
  maxCuts: 1,
  mode: 'bin',
  pieces: [
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1]],
    [[0, 0], [1, 0], [2, 0], [1, 1]]
  ]
}

export const SAMPLE_BIN_5 = {
  N: 5,
  blocked: [],
  maxCuts: 1,
  mode: 'bin',
  pieces: [
    [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
    [[0, 0], [1, 0], [2, 0], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]]
  ]
}

export function solveWithCuts({
  N,
  blocked = [],
  pieces,
  mode = 'bin',
  maxCuts = 1,
  oncePerPiece = false,
  allowRotate = false,
  maxNodes = 400000
}) {
  if (N !== 4 && N !== 5) {
    return { cuts: [], placements: [], binned: [], truncated: false, reason: 'Board size must be 4x4 or 5x5.' }
  }
  if (mode !== 'bin' && mode !== 'mercy') {
    return { cuts: [], placements: [], binned: [], truncated: false, reason: 'Mode must be "bin" or "mercy".' }
  }
  const cutLimit = Math.max(0, Math.min(2, Math.trunc(maxCuts)))
  const initial = pieces
    .map((cells, i) => ({
      id: String(i + 1),
      originIndex: i,
      cells: normalizeCells(cells),
      wasCut: false
    }))
    .filter(p => p.cells.length > 0)

  if (!initial.length) {
    return { cuts: [], placements: [], binned: [], truncated: false, reason: 'Add at least one piece to solve.' }
  }
  if (initial.length + cutLimit > 26) {
    return { cuts: [], placements: [], binned: [], truncated: false, reason: 'Use at most 24 starting pieces.' }
  }

  for (const p of initial) p.key = shapeKey(p.cells)

  const totalCells = N * N
  const full = (1 << totalCells) - 1
  let blockedMask = 0
  for (const [x, y] of blocked) {
    if (x >= 0 && x < N && y >= 0 && y < N) blockedMask |= 1 << (y * N + x)
  }
  const openCells = totalCells - popcount(blockedMask)
  if (openCells === 0) {
    return { cuts: [], placements: [], binned: [], truncated: false, reason: 'Every square on the board is blocked.' }
  }

  const totalPieceArea = initial.reduce((s, p) => s + p.cells.length, 0)
  if (mode === 'mercy' && totalPieceArea !== openCells) {
    return {
      cuts: [],
      placements: [],
      binned: [],
      truncated: false,
      reason: `Zero-Bin mode requires exact area match (${totalPieceArea} piece squares vs ${openCells} open squares).`
    }
  }
  if (mode === 'bin' && totalPieceArea < openCells) {
    return {
      cuts: [],
      placements: [],
      binned: [],
      truncated: false,
      reason: `Not enough squares (${totalPieceArea} piece squares vs ${openCells} open squares).`
    }
  }

  const optionCache = new Map()
  function optionsForShape(piece) {
    let cached = optionCache.get(piece.key)
    if (cached) return cached
    const orientations = allowRotate ? uniqueRotations(piece.cells) : [piece.cells]
    const list = []
    for (const shape of orientations) {
      const w = Math.max(...shape.map(([x]) => x)) + 1
      const h = Math.max(...shape.map(([, y]) => y)) + 1
      if (w > N || h > N) continue
      for (let oy = 0; oy <= N - h; oy++) {
        for (let ox = 0; ox <= N - w; ox++) {
          const mask = buildMask(N, shape, ox, oy)
          if (mask & blockedMask) continue
          const bit = 31 - Math.clz32(mask & -mask)
          list.push({ bit, mask, cells: shape.map(([x, y]) => [ox + x, oy + y]) })
        }
      }
    }
    optionCache.set(piece.key, list)
    return list
  }

  let nodes = 0
  let truncated = false

  function tryPack(currentPieces) {
    const byBit = Array.from({ length: totalCells }, () => [])
    let usableArea = 0
    for (let i = 0; i < currentPieces.length; i++) {
      const p = currentPieces[i]
      const opts = optionsForShape(p)
      if (!opts.length) {
        if (mode === 'mercy') return null
        continue
      }
      usableArea += p.cells.length
      for (const opt of opts) {
        byBit[opt.bit].push({ i, key: p.key, mask: opt.mask, cells: opt.cells, size: p.cells.length })
      }
    }
    if (usableArea < openCells) return null

    const chosen = []
    function visit(board, usedMask, freeLeft, remArea) {
      if (board === full) return true
      if (remArea < freeLeft) return false
      if (++nodes > maxNodes) {
        truncated = true
        return false
      }
      const free = full ^ board
      const bit = 31 - Math.clz32(free & -free)
      const list = byBit[bit]
      if (!list.length) return false
      const triedKeys = new Set()
      for (const opt of list) {
        const pBit = 1 << opt.i
        if (usedMask & pBit) continue
        if (board & opt.mask) continue
        const dedup = opt.key + ':' + opt.mask
        if (triedKeys.has(dedup)) continue
        triedKeys.add(dedup)
        chosen.push(opt)
        if (visit(board | opt.mask, usedMask | pBit, freeLeft - opt.size, remArea - opt.size)) return true
        chosen.pop()
        if (truncated) return false
      }
      return false
    }

    if (!visit(blockedMask, 0, openCells, usableArea)) return null
    const usedSet = new Set(chosen.map(c => c.i))
    const placements = chosen
      .map(c => ({ pieceId: currentPieces[c.i].id, originIndex: currentPieces[c.i].originIndex, cells: c.cells }))
      .sort((a, b) => a.originIndex - b.originIndex || a.pieceId.localeCompare(b.pieceId))
    const binned = currentPieces
      .filter((_, i) => !usedSet.has(i))
      .map(p => ({ pieceId: p.id, originIndex: p.originIndex, cells: p.cells }))
    return { placements, binned }
  }

  function stateSignature(currentPieces) {
    return currentPieces
      .map(p => p.key + (oncePerPiece && p.wasCut ? '*' : ''))
      .sort()
      .join('|')
  }

  const cutCache = new Map()
  function cutsFor(piece) {
    let c = cutCache.get(piece.key)
    if (!c) {
      c = validCuts(piece.cells)
      cutCache.set(piece.key, c)
    }
    return c
  }

  const seenStates = new Set()

  function searchCuts(currentPieces, remaining, cutLog) {
    if (truncated) return null
    if (remaining === 0) {
      const packed = tryPack(currentPieces)
      return packed ? { cuts: cutLog.slice(), ...packed } : null
    }
    for (let i = 0; i < currentPieces.length; i++) {
      const p = currentPieces[i]
      if (oncePerPiece && p.wasCut) continue
      for (const opt of cutsFor(p)) {
        const [h1, h2] = opt.halves
        const nextPieces = currentPieces.slice()
        const id1 = p.id + 'a'
        const id2 = p.id + 'b'
        nextPieces.splice(
          i,
          1,
          { id: id1, originIndex: p.originIndex, cells: h1, key: shapeKey(h1), wasCut: true },
          { id: id2, originIndex: p.originIndex, cells: h2, key: shapeKey(h2), wasCut: true }
        )
        const nextRem = remaining - 1
        const sig = nextRem + '@' + stateSignature(nextPieces)
        if (seenStates.has(sig)) continue
        seenStates.add(sig)

        cutLog.push({
          pieceId: p.id,
          originIndex: p.originIndex,
          beforeCells: p.cells,
          axis: opt.axis,
          at: opt.at,
          halves: [h1, h2],
          halfIds: [id1, id2]
        })
        const found = searchCuts(nextPieces, nextRem, cutLog)
        if (found) return found
        cutLog.pop()
        if (truncated) return null
      }
    }
    return null
  }

  for (let targetCuts = 0; targetCuts <= cutLimit; targetCuts++) {
    const found = searchCuts(initial, targetCuts, [])
    if (found) return { ...found, truncated: false, reason: '' }
    if (truncated) break
  }

  return {
    cuts: [],
    placements: [],
    binned: [],
    truncated,
    reason: truncated
      ? 'Search limit reached.'
      : `No solution found using up to ${cutLimit} cut${cutLimit === 1 ? '' : 's'}.`
  }
}

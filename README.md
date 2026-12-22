# polyomino-cut-solver

A lightweight, zero-dependency JavaScript **25-bit bitmask exact-cover solver** for 4×4 and 5×5 fixed-orientation polyomino puzzles with **0, 1, or 2 straight-line scissor cuts**.

Built to power the interactive web solver and playable game modes on **[Block Puzzle Pro](https://blockpuzzle.pro/)**:

- **Live interactive cutting solver (draw pieces + dashed seam output):** https://blockpuzzle.pro/block-puzzle-torture/solver/
- **Play Cut & Bin (16 boards) + Zero-Bin Mercy Mode (24 flower boards):** https://blockpuzzle.pro/block-puzzle-torture/
- **Technical write-up:** [How I built a 1–2 cut polyomino bitmask solver that runs in 1ms in the browser](https://playbasketballbros-engineering.hashnode.dev/how-i-built-a-1-2-cut-polyomino-bitmask-solver-that-runs-in-1ms-in-the-browser)

> Inspired by the viral cutting-block puzzle genre (*Block Puzzle* / *Block Puzzle Torture* by [@aaffffffffff123](https://github.com/aaffffffffff123-lang)). This library and the puzzles on blockpuzzle.pro are 100% independent open-web implementations.

---

## Features

- **Zero dependencies**, pure ES module (works in Node.js 18+ and modern browsers).
- **Sub-millisecond packing:** Represents a 4×4 or 5×5 board in a single 32-bit integer mask (16 or 25 bits) and branches on the lowest open square via `31 - Math.clz32(free & -free)`.
- **Minimal-cut iterative deepening (`0 → 1 → 2`):** Always finds the fewest cuts required, deduplicating symmetric cut orders via canonical piece-multiset signatures.
- **Two rulesets:**
  - `mode: 'bin'` (**Cut & Bin**): total piece area ≥ open board cells; unused pieces and trimmed offcuts are returned in `binned`.
  - `mode: 'mercy'` (**Zero-Bin**): total piece area === open board cells; every single cut half must fit on the board (supports `blocked` / flower obstacle cells).
- **Optional constraints:** `oncePerPiece: true` (each starting block can be cut at most once) and `allowRotate: false | true`.

---

## Usage

```js
import { solveWithCuts, SAMPLE_BIN_4, SAMPLE_BIN_5 } from './src/index.js'

const result = solveWithCuts({
  ...SAMPLE_BIN_4,
  oncePerPiece: true
})

console.log('Cuts:', result.cuts)
console.log('Placements:', result.placements)
console.log('Trash bin pieces:', result.binned)
```

### Run tests

```bash
npm test
```

## License

MIT © [Block Puzzle Pro](https://blockpuzzle.pro/)

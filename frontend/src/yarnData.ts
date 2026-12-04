// Yarn and hook data for the yarn helper. Everything you might want to adjust is here; the
// logic that uses it is in yarn.ts.

// ---------- Yarn weights ----------
// The Craft Yarn Council's Standard Yarn Weight System (craftyarncouncil.com/standards/yarn-weight-system).
// `label` is the hook range printed on yarn labels (for garments). Amigurumi is worked tighter so
// stuffing doesn't show, so `amigurumi` is the range we suggest: about 1-2 mm smaller.

export type WeightId = 'lace' | 'superFine' | 'fine' | 'light' | 'medium' | 'bulky' | 'superBulky' | 'jumbo'

export interface YarnWeight {
  id: WeightId
  number: number   // the CYC number on the label (0-7)
  name: string     // the CYC name
  also: string     // what it's often called
  short: string    // in sentences: "worsted acrylic"
  wpi: [number, number]       // wraps per inch, CYC
  label: [number, number]     // hook range on the label, mm
  amigurumi: [number, number] // hook range for firm amigurumi fabric, mm
  thickness: number           // rough strand thickness, mm (used for the gauge estimate)
}

export const WEIGHTS: YarnWeight[] = [
  { id: 'lace', number: 0, name: 'Lace', also: 'thread, fingering 10-count', short: 'lace',
    wpi: [30, 40], label: [1.4, 2.25], amigurumi: [1.25, 1.75], thickness: 0.6 },
  { id: 'superFine', number: 1, name: 'Super fine', also: 'sock, fingering, baby', short: 'fingering',
    wpi: [14, 30], label: [2.25, 3.5], amigurumi: [2, 2.5], thickness: 1.0 },
  { id: 'fine', number: 2, name: 'Fine', also: 'sport, baby', short: 'sport',
    wpi: [12, 18], label: [3.5, 4.5], amigurumi: [2.5, 3], thickness: 1.4 },
  { id: 'light', number: 3, name: 'Light', also: 'DK, light worsted', short: 'DK',
    wpi: [11, 15], label: [4.5, 5.5], amigurumi: [3, 3.5], thickness: 1.8 },
  { id: 'medium', number: 4, name: 'Medium', also: 'worsted, afghan, aran', short: 'worsted',
    wpi: [9, 12], label: [5.5, 6.5], amigurumi: [3.5, 4.25], thickness: 2.3 },
  { id: 'bulky', number: 5, name: 'Bulky', also: 'chunky, craft, rug', short: 'bulky',
    wpi: [6, 9], label: [6.5, 9], amigurumi: [4.5, 5.5], thickness: 3.2 },
  { id: 'superBulky', number: 6, name: 'Super bulky', also: 'super chunky, roving, blanket', short: 'super bulky',
    wpi: [5, 6], label: [9, 15], amigurumi: [6, 8], thickness: 5 },
  { id: 'jumbo', number: 7, name: 'Jumbo', also: 'jumbo, roving', short: 'jumbo',
    wpi: [1, 4], label: [15, 25], amigurumi: [9, 12], thickness: 8 },
]

// The CYC wraps-per-inch ranges overlap; these are the cut-offs we use to pick one weight.
// A yarn with at least `min` wraps per inch is this weight (checked from the top down).
export const WPI_CUTOFFS: { min: number; weight: WeightId }[] = [
  { min: 30, weight: 'lace' },
  { min: 19, weight: 'superFine' },
  { min: 15, weight: 'fine' },
  { min: 12, weight: 'light' },
  { min: 9, weight: 'medium' },
  { min: 7, weight: 'bulky' },
  { min: 5, weight: 'superBulky' },
  { min: 0, weight: 'jumbo' },
]

// ---------- Fibers ----------
// width: how much wider a stitch comes out than plain smooth yarn of the same weight.
// rows: rows per inch compared with stitches per inch (single crochet rounds are a bit
// shorter than they are wide).

export type FiberId = 'acrylic' | 'cotton' | 'wool' | 'chenille' | 'mohair' | 'velvet'

export interface Fiber {
  id: FiberId
  name: string
  short: string // in sentences: "worsted acrylic"
  width: number
  rows: number
  tip: string
}

export const FIBERS: Fiber[] = [
  { id: 'acrylic', name: 'Acrylic', short: 'acrylic', width: 1, rows: 1.1,
    tip: 'Cheap, sturdy and comes in every color: a good first amigurumi yarn. It can split, so a hook with a rounded head helps.' },
  { id: 'cotton', name: 'Cotton', short: 'cotton', width: 0.97, rows: 1.15,
    tip: 'Crisp, clear stitches that hold their shape, great for small details. It has no stretch, so it is harder on your hands.' },
  { id: 'wool', name: 'Wool', short: 'wool', width: 1, rows: 1.1,
    tip: 'Springy and warm with a soft halo. Hand wash only: it can felt in the machine.' },
  { id: 'chenille', name: 'Chenille / plush (blanket yarn)', short: 'chenille', width: 1.15, rows: 1.05,
    tip: 'Big, squishy results; stitches are hard to see, so use a stitch marker every round. Keep stitches tight or loops work loose ("worming").' },
  { id: 'mohair', name: 'Mohair / fluffy', short: 'mohair', width: 1.05, rows: 1.1,
    tip: 'The halo hides your stitches, so count carefully, and it is hard to pull back. Brush it when finished for a fuzzy look.' },
  { id: 'velvet', name: 'Velvet', short: 'velvet', width: 1.1, rows: 1.08,
    tip: 'Soft and shiny but slippery: keep an even tension, and knot cut ends twice because it frays.' },
]

// ---------- Hooks ----------
// Common hook sizes in mm with their US names (steel hooks for the smallest ones).

export interface Hook {
  mm: number
  us?: string
}

export const HOOKS: Hook[] = [
  { mm: 1.25, us: 'steel 8' }, { mm: 1.5, us: 'steel 7' }, { mm: 1.75, us: 'steel 4' },
  { mm: 2 }, { mm: 2.25, us: 'B-1' }, { mm: 2.5 }, { mm: 2.75, us: 'C-2' }, { mm: 3 },
  { mm: 3.25, us: 'D-3' }, { mm: 3.5, us: 'E-4' }, { mm: 3.75, us: 'F-5' }, { mm: 4, us: 'G-6' },
  { mm: 4.5, us: '7' }, { mm: 5, us: 'H-8' }, { mm: 5.5, us: 'I-9' }, { mm: 6, us: 'J-10' },
  { mm: 6.5, us: 'K-10½' }, { mm: 7 }, { mm: 8, us: 'L-11' }, { mm: 9, us: 'M/N-13' },
  { mm: 10, us: 'N/P-15' }, { mm: 11.5, us: 'P-16' }, { mm: 12 }, { mm: 15, us: 'P/Q' },
  { mm: 16, us: 'Q' }, { mm: 19, us: 'S' }, { mm: 25, us: 'T/U/X' },
]

// ---------- Gauge model ----------
// A single crochet comes out about this many times (hook + strand thickness) wide. Tuned so
// worsted acrylic on a 3.5 mm hook gives about 5.5 sc per inch, a common amigurumi gauge.
export const STITCH_WIDTH = 0.8

// A hook more than this far (mm) above the amigurumi range makes fabric too open for stuffing;
// more than this far below makes it very stiff and hard to work.
export const TOO_LOOSE = 0.25
export const TOO_TIGHT = 0.75

// ---------- Yarn amounts ----------
// A single crochet uses about this many stitch-widths of yarn (worsted: about 1.3 in per sc)
export const YARN_PER_STITCH = 7
// Extra on top of the estimate for tails, joins and swatching, and the step yards are rounded up to
export const YARN_EXTRA = 0.15
export const YARN_ROUND_TO = 5

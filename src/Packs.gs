/**
 * #98 Minh's GCSE 0580 notes packs (the "Pack Plan" of his 0580 question bank): ID + title only, no file paths.
 * Items carry "pack": "24"; skill-map sub-skills may carry "packs": ["24"]. The profile's Path section shows one button per
 * pack that has live 0580 items ("24 · Differentiation"); the Assignments builder can pick by pack. Year-2 packs first in
 * Minh's plan: 13, 18, 19, 20, 21–25, 29, 31, 34, 40–41, 43, 46–47.
 */
var PACKS_ = [
  { id: "01", title: "Types of number" },
  { id: "02", title: "Fractions, decimals, ordering and the four operations" },
  { id: "03", title: "Powers, roots and indices" },
  { id: "04", title: "Standard form" },
  { id: "05", title: "Estimation and limits of accuracy" },
  { id: "06", title: "Ratio, proportion and rates" },
  { id: "07", title: "Percentages and exponential growth and decay" },
  { id: "08", title: "Time, money and using a calculator" },
  { id: "09", title: "Surds" },
  { id: "10", title: "Sets and Venn diagrams" },
  { id: "11", title: "Introduction to algebra and expanding" },
  { id: "12", title: "Factorising and completing the square" },
  { id: "13", title: "Algebraic fractions" },
  { id: "14", title: "Indices II" },
  { id: "15", title: "Linear equations and rearranging formulas" },
  { id: "16", title: "Simultaneous equations" },
  { id: "17", title: "Quadratic equations" },
  { id: "18", title: "Inequalities and regions" },
  { id: "19", title: "Sequences" },
  { id: "20", title: "Proportion" },
  { id: "21", title: "Graphs in practical situations" },
  { id: "22", title: "Graphs of functions" },
  { id: "23", title: "Sketching curves" },
  { id: "24", title: "Differentiation" },
  { id: "25", title: "Functions" },
  { id: "26", title: "Straight-line graphs" },
  { id: "27", title: "Length, midpoint, parallel and perpendicular lines" },
  { id: "28", title: "Geometrical terms, constructions, scale drawings and bearings" },
  { id: "29", title: "Similarity" },
  { id: "30", title: "Angles and symmetry" },
  { id: "31", title: "Circle theorems" },
  { id: "32", title: "Units, perimeter and area" },
  { id: "33", title: "Circles, arcs and sectors" },
  { id: "34", title: "Surface area and volume" },
  { id: "35", title: "Pythagoras' theorem and right-angled trigonometry" },
  { id: "36", title: "Exact values, trigonometric graphs and equations" },
  { id: "37", title: "Sine rule, cosine rule and area of a triangle" },
  { id: "38", title: "Trigonometry in 3D" },
  { id: "39", title: "Transformations" },
  { id: "40", title: "Vectors and magnitude" },
  { id: "41", title: "Vector geometry" },
  { id: "42", title: "Probability and expected frequency" },
  { id: "43", title: "Combined events and conditional probability" },
  { id: "44", title: "Data, averages and statistical charts" },
  { id: "45", title: "Scatter diagrams" },
  { id: "46", title: "Cumulative frequency" },
  { id: "47", title: "Histograms" }
];
/** "24" / 24 / "Pack 24" → "24"; '' when not a pack. */
function packId_(v) { var m = /(\d{1,2})\s*$/.exec(String(v === undefined || v === null ? '' : v)); return m ? ('0' + Number(m[1])).slice(-2) : ''; }
function packTitle_(id) { for (var i = 0; i < PACKS_.length; i++) if (PACKS_[i].id === id) return PACKS_[i].title; return ''; }
/** An item's packs ("pack": "24" or ["24", "25"], at the top or in tags) → "24" / "24,25". */
function packsOfItem_(q) {
  var t = q.tags || {}, v = q.pack !== undefined ? q.pack : t.pack;
  return (Array.isArray(v) ? v : String(v === undefined || v === null ? '' : v).split(/[,;\s]+/)).map(packId_).filter(String).join(',');
}

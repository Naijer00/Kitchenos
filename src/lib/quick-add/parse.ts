// Turns a typed or dictated shopping summary into separate items, e.g.
// "2 litres of oat milk, a dozen eggs and some spinach" ->
//   [{ name: "oat milk", quantity: 2, unit: "L" }, { name: "eggs", quantity: 12, unit: "pcs" }, { name: "spinach" }]
// Pure and dependency-free so it can run anywhere and be unit tested.

export type ParsedItem = {
  raw: string;
  name: string;
  quantity?: number;
  unit?: string;
};

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, half: 0.5, "a couple": 2, couple: 2,
  dozen: 12, "a dozen": 12, "half a dozen": 6,
  // German, for dictation in German
  ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, "fünf": 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, "zwölf": 12,
};

// Spoken/written unit -> unit used in the app (see UNITS in lib/types.ts)
const UNIT_WORDS: Record<string, string> = {
  g: "g", gram: "g", grams: "g", gramm: "g",
  kg: "kg", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg", kilogramm: "kg",
  ml: "ml", millilitre: "ml", millilitres: "ml", milliliter: "ml", milliliters: "ml",
  l: "L", litre: "L", litres: "L", liter: "L", liters: "L",
  pc: "pcs", pcs: "pcs", piece: "pcs", pieces: "pcs", "stück": "pcs", stk: "pcs",
  pack: "pack", packs: "pack", packet: "pack", packets: "pack", package: "pack", packages: "pack", packung: "pack", packungen: "pack",
  bag: "bag", bags: "bag", "tüte": "bag", "tüten": "bag",
  bottle: "bottle", bottles: "bottle", flasche: "bottle", flaschen: "bottle",
  can: "can", cans: "can", tin: "can", tins: "can", dose: "can", dosen: "can",
  jar: "jar", jars: "jar", glas: "jar", "gläser": "jar",
  carton: "container", cartons: "container", tub: "container", tubs: "container", box: "container", boxes: "container", container: "container", containers: "container",
  bunch: "bunch", bunches: "bunch", bund: "bunch",
  slice: "slice", slices: "slice",
  cup: "cup", cups: "cup", becher: "cup",
  loaf: "pcs", loaves: "pcs", head: "pcs", heads: "pcs",
};

// Filler words people say that are not part of the food name
const LEADING_FILLER = /^(?:and|und|also|plus|some|a few|few|a bit of|a little|etwas|ein paar|i got|i bought|got|bought|ich habe|habe|we got)\s+/i;
const TRAILING_FILLER = /\s+(?:too|as well|also|auch)$/i;

function toNumber(token: string): number | undefined {
  const t = token.toLowerCase();
  if (t in NUMBER_WORDS) return NUMBER_WORDS[t];
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function cleanName(s: string) {
  return s
    .replace(/^(?:of|von|vom|der|die|das)\s+/i, "")
    .replace(/[.!?;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function parseOne(raw: string): ParsedItem | null {
  let s = raw.trim();
  for (let i = 0; i < 3; i++) s = s.replace(LEADING_FILLER, "");
  s = s.replace(TRAILING_FILLER, "").trim();
  if (!s) return null;

  let quantity: number | undefined;
  let unit: string | undefined;

  // multi-word quantities first ("half a dozen", "a dozen", "a couple of")
  const multi = s.match(/^(half a dozen|a dozen|a couple)(?:\s+of)?\s+(.*)$/i);
  if (multi) {
    quantity = NUMBER_WORDS[multi[1].toLowerCase()];
    s = multi[2];
  } else {
    // "2kg rice" / "500g tofu" / "1.5 l milk"
    const glued = s.match(/^(\d+(?:[.,]\d+)?)([a-zA-Zäöü]+)\s+(.*)$/);
    if (glued && UNIT_WORDS[glued[2].toLowerCase()]) {
      quantity = toNumber(glued[1]);
      unit = UNIT_WORDS[glued[2].toLowerCase()];
      s = glued[3];
    } else {
      const first = s.match(/^(\S+)\s+(.*)$/);
      const n = first ? toNumber(first[1]) : undefined;
      if (first && n !== undefined) {
        quantity = n;
        s = first[2];
        if (/^dozen\s+/i.test(s)) { quantity = (quantity ?? 1) * 12; s = s.replace(/^dozen\s+/i, ""); }
      }
    }
  }

  // optional unit after the number: "2 bags of spinach", "3 Flaschen Wasser"
  if (!unit) {
    const u = s.match(/^(\S+)\s+(.*)$/);
    if (u && UNIT_WORDS[u[1].toLowerCase()]) {
      unit = UNIT_WORDS[u[1].toLowerCase()];
      s = u[2];
    }
  }

  const name = cleanName(s);
  if (!name) return null;
  if (quantity !== undefined && !unit) unit = "pcs";
  return { raw: raw.trim(), name, quantity, unit };
}

/** Split free text into items. Separators: new lines, commas, semicolons, "and"/"und". */
export function parseShoppingText(text: string): ParsedItem[] {
  const parts = text
    .replace(/(\d),(\d)/g, "$1.$2") // German decimal comma: "1,5 kg" is one item
    .split(/[\n,;]+|\s+(?:and|und|plus)\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);
  const items: ParsedItem[] = [];
  for (const p of parts) {
    const item = parseOne(p);
    if (item) items.push(item);
  }
  return items;
}

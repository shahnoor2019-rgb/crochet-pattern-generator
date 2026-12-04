package com.noor.backend.engine;

// Writes the instruction for one round that goes from any stitch count to any other,
// spreading the increases or decreases evenly:
//   30 -> 36  "(4 sc, inc) x6"
//   28 -> 23  "(3 sc, dec) x5, 3 sc"
//    6 -> 12  "inc in each st"
public final class Stitches {

    private Stitches() {}

    // Crochet limits: a round can at most double (inc in every stitch) or halve (dec every pair)
    public static boolean canChange(int from, int to) {
        return from > 0 && to > 0 && to <= 2 * from && 2 * to >= from;
    }

    public static String change(int from, int to) {
        if (!canChange(from, to)) {
            throw new IllegalArgumentException("Can't go from " + from + " to " + to + " sts in one round");
        }
        if (to == from) return "sc in each st around";
        if (to > from) return spread(from, to - from, 1, "inc", "inc in each st");
        return spread(from, from - to, 2, "dec", null);
    }

    // Spread `count` changes over `from` stitches. Each change works `uses` stitches (inc 1, dec 2);
    // the repeat is padded with plain sc, and any stitches left over are worked at the end.
    private static String spread(int from, int count, int uses, String change, String everyStitch) {
        int perRepeat = from / count;
        int leftover = from - perRepeat * count;
        int plain = perRepeat - uses;

        if (plain == 0 && leftover == 0 && everyStitch != null) return everyStitch;

        String unit = plain > 0 ? plain + " sc, " + change : change;
        String repeats = count == 1 ? unit : (plain > 0 ? "(" + unit + ")" : unit) + " x" + count;
        return leftover > 0 ? repeats + ", " + leftover + " sc" : repeats;
    }
}

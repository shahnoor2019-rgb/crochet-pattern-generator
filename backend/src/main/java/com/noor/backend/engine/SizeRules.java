package com.noor.backend.engine;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// What sizes each kind of part can actually be crocheted at, for a given gauge. This is the one
// place these rules live: the generator, the /api/limits endpoint and (through that endpoint) the
// frontend's snapping and "too small" checks all use these numbers.
//
// A part's width turns into stitches, its height into rows:
//   AROUND - the width is a circumference: s stitches make a piece s / (pi * spi) inches across.
//            Worked in rounds from a 6-stitch magic ring, each increase round adds 6, so widths
//            come in steps of 6 stitches.
//   ACROSS - the width is straight across: s stitches are s / spi inches (rectangles, flat ovals).
// and the height is either a count of rows (each rowFactor / rpi inches), LOCKED to the width
// (spheres, circles), or DRAWN, meaning only the drawing uses it and the pattern ignores it.
public final class SizeRules {

    public enum Across { AROUND, ACROSS }

    public enum Height { ROWS, LOCKED, DRAWN }

    // minStitches/stitchStep and minRows are in stitches and rows, so they don't depend on gauge.
    // eitherSide: a flat oval is worked along its longer side, so the rows rule applies to the
    // shorter side and the stitch rule to how much longer the other side is.
    public record Rule(String label, Across across, int minStitches, int stitchStep,
                       Height height, int minRows, double rowFactor, boolean eitherSide) {}

    // A part's limits at one gauge. Steps are exact (not rounded) so the frontend can snap with the
    // very same arithmetic: width = max(minWidthSteps, round(w / widthStep)) * widthStep, and the
    // same for rows. minWidth/minHeight are those products, in inches.
    public record Limits(String label, double minWidth, double minHeight, double widthStep, double heightStep,
                         int minWidthSteps, int minRows, Height height, boolean eitherSide) {}

    public record Size(double width, double height) {}

    private static Rule around(String label, int minStitches, Height height, int minRows, double rowFactor) {
        return new Rule(label, Across.AROUND, minStitches, 6, height, minRows, rowFactor, false);
    }

    private static Rule flatOval(String label, int minRows) {
        // rows here are the increase rounds around the chain; each adds a stitch at both ends,
        // so the short side grows by 2 rows' worth
        return new Rule(label, Across.ACROSS, 0, 1, Height.ROWS, minRows, 2, true);
    }

    private static final Map<String, Rule> RULES = new LinkedHashMap<>();

    static {
        // Basic shapes
        RULES.put("circle", around("flat circle", 6, Height.LOCKED, 0, 1));               // 1 round
        RULES.put("sphere", around("sphere", 18, Height.LOCKED, 0, 1));                   // 3 inc, 1 even, 2 dec rounds
        RULES.put("halfSphere", around("half sphere", 12, Height.LOCKED, 0, 1));          // 2 inc rounds and an edge
        RULES.put("oval", around("oval", 18, Height.ROWS, 6, 1));
        RULES.put("cylinder", around("cylinder", 12, Height.ROWS, 2, 1));                 // a 2-round base and 2 wall rounds
        RULES.put("cone", around("cone", 6, Height.ROWS, 3, 1));                          // magic ring and 2 more rounds
        RULES.put("rectangle", new Rule("rectangle", Across.ACROSS, 3, 1, Height.ROWS, 3, 1, false));

        // Heads and bodies
        RULES.put("roundHead", around("round head", 18, Height.LOCKED, 0, 1));
        RULES.put("eggBody", around("egg body", 18, Height.ROWS, 6, 1));
        RULES.put("pearBody", around("pear body", 18, Height.ROWS, 7, 1 / 1.3));          // rows run over the curve

        // Face
        RULES.put("snout", around("snout", 12, Height.DRAWN, 0, 1));                      // its depth follows its width
        RULES.put("muzzle", flatOval("muzzle", 2));
        RULES.put("beak", around("beak", 6, Height.ROWS, 3, 1));
        RULES.put("nose", flatOval("nose", 1));
        RULES.put("roundEye", around("crocheted eye", 6, Height.LOCKED, 0, 1));
        RULES.put("ovalEye", flatOval("oval eye", 1));

        // Ears
        RULES.put("roundEar", around("round ear", 12, Height.DRAWN, 0, 1));
        RULES.put("flatEar", around("flat ear", 12, Height.DRAWN, 0, 1));                 // folded in half
        RULES.put("pointyEar", around("pointy ear", 6, Height.ROWS, 3, 1));
        RULES.put("floppyEar", around("floppy ear", 6, Height.ROWS, 2, 1));

        // Limbs and tails
        RULES.put("arm", around("arm", 6, Height.ROWS, 2, 1));
        RULES.put("leg", around("leg", 6, Height.ROWS, 2, 1));
        RULES.put("paw", around("paw", 6, Height.ROWS, 2, 1));
        RULES.put("wing", around("wing", 6, Height.ROWS, 3, 1));
        RULES.put("tail", around("tail", 6, Height.ROWS, 3, 1));

        // Drawn by the user: a magic ring and a few rounds
        RULES.put("custom", around("custom shape", 6, Height.ROWS, 4, 1));

        // safetyEye, sleepyEye and stitchedNose aren't crocheted, so they have no limits
    }

    private SizeRules() {}

    public static Map<String, Rule> all() {
        return RULES;
    }

    // The rule for a part: by its kind, falling back to its basic shape. Null: no limits.
    public static Rule ruleFor(String kind, String type) {
        if (kind != null && !kind.isBlank()) {
            if (RULES.containsKey(kind)) return RULES.get(kind);
            if (NOT_CROCHETED.contains(kind)) return null;
        }
        return type == null ? null : RULES.get(type);
    }

    public static final List<String> NOT_CROCHETED = List.of("safetyEye", "sleepyEye", "stitchedNose");

    // ---------- In inches, at a gauge ----------

    static double widthStep(Rule r, Gauge g) {
        return r.across() == Across.AROUND ? r.stitchStep() / (Math.PI * g.stitchesPerInch()) : r.stitchStep() / g.stitchesPerInch();
    }

    static double heightStep(Rule r, Gauge g) {
        return r.rowFactor() / g.rowsPerInch();
    }

    public static Limits limits(Rule r, Gauge g) {
        double minHeight = r.height() == Height.ROWS ? r.minRows() * heightStep(r, g) : 0;
        double minWidth = r.eitherSide() ? minHeight : minSteps(r) * widthStep(r, g);
        if (r.height() == Height.LOCKED) minHeight = minWidth;
        return new Limits(r.label(), minWidth, minHeight, widthStep(r, g), heightStep(r, g),
                minSteps(r), r.height() == Height.ROWS ? r.minRows() : 0, r.height(), r.eitherSide());
    }

    public static Map<String, Limits> limits(Gauge g) {
        Map<String, Limits> table = new LinkedHashMap<>();
        RULES.forEach((kind, rule) -> table.put(kind, limits(rule, g)));
        return table;
    }

    // ---------- Snapping and checking a drawn size ----------
    // A drawn size is crocheted at the nearest whole number of stitch steps and rows, so a part
    // is too small when that rounds to fewer than the minimum.

    private static long steps(double size, double step) {
        return Math.round(size / step);
    }

    private static int minSteps(Rule r) {
        return r.minStitches() / r.stitchStep();
    }

    public static boolean tooSmall(Rule r, double width, double height, Gauge g) {
        if (r == null) return false;
        if (r.eitherSide()) return steps(Math.min(width, height), heightStep(r, g)) < r.minRows();
        if (steps(width, widthStep(r, g)) < minSteps(r)) return true;
        return r.height() == Height.ROWS && steps(height, heightStep(r, g)) < r.minRows();
    }

    // The nearest size the pattern can produce, never below the minimum. LOCKED and DRAWN
    // heights are left as drawn (the drawing keeps its proportions).
    public static Size snap(Rule r, double width, double height, Gauge g) {
        if (r == null) return new Size(width, height);
        double hs = heightStep(r, g);
        if (r.eitherSide()) {
            boolean wide = width >= height;
            double shortSide = Math.max(r.minRows(), steps(Math.min(width, height), hs)) * hs;
            double ws = widthStep(r, g);
            double longSide = shortSide + Math.max(0, steps(Math.max(width, height) - shortSide, ws)) * ws;
            return wide ? new Size(round(longSide), round(shortSide)) : new Size(round(shortSide), round(longSide));
        }
        double ws = widthStep(r, g);
        double w = Math.max(minSteps(r), steps(width, ws)) * ws;
        double h = r.height() == Height.ROWS ? Math.max(r.minRows(), steps(height, hs)) * hs : height;
        return new Size(round(w), round(h));
    }

    // Three decimals: plenty for inches, and keeps JSON and the fixture readable
    static double round(double v) {
        return Math.round(v * 1000) / 1000.0;
    }

    // ---------- Upper limits ----------

    // Inches of yarn one single crochet uses, in stitch widths (the frontend's yardage uses the same)
    public static final double YARN_PER_STITCH = 7;
    public static final int MANY_ROUNDS = 120;
    public static final int LOTS_OF_YARN = 250;          // yards
    public static final int MAX_ROUNDS = 1500;           // beyond this we refuse to write the pattern
    public static final int MAX_STITCHES_AROUND = 3000;

    public static double yards(List<Round> rounds, Gauge g) {
        int stitches = rounds.stream().filter(r -> !r.isNote()).mapToInt(Round::stitchCount).sum();
        return stitches * YARN_PER_STITCH / g.stitchesPerInch() / 36;
    }

    // Before generating anything: is this so big it can't be a real pattern? (Also keeps a
    // mistyped 5000-inch part from making the server write millions of rounds.)
    public static void requireCrochetable(String name, double width, double height, Gauge g) {
        double stitchesAround = Math.PI * Math.max(width, height) * g.stitchesPerInch();
        double rows = Math.PI * Math.max(width, height) * g.rowsPerInch();
        if (stitchesAround > MAX_STITCHES_AROUND || rows > MAX_ROUNDS) {
            throw new IllegalArgumentException(name + " is too big to crochet at this gauge (about "
                    + Math.round(rows) + " rounds of up to " + Math.round(stitchesAround)
                    + " stitches). Make it smaller or use a thicker yarn.");
        }
    }

    public static String inches(double v) {
        return String.format(java.util.Locale.ROOT, "%.1f in", v);
    }
}

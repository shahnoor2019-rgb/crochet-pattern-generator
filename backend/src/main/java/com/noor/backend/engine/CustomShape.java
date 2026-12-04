package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

// A part drawn as a side profile and spun around its center line (a surface of revolution).
// Worked in rounds from the top of the profile to the bottom; every round is a circle,
// so only the outline from the side can be custom.
public class CustomShape implements Shape {

    // One point of the right half of the outline, in inches:
    // radius = distance from the center line, depth = distance down from the top
    public record Point(double radius, double depth) {}

    private static final int MIN_STITCHES = 6;
    private static final int CLOSE_WITHIN = 12; // a closed end is pulled shut once it's this small

    private final List<Point> profile;
    private final boolean openTop;
    private final boolean openBottom;

    public CustomShape(List<Point> profile, boolean openTop, boolean openBottom) {
        if (profile == null || profile.size() < 2) {
            throw new IllegalArgumentException("A custom shape needs at least 2 profile points");
        }
        for (Point p : profile) {
            if (!Double.isFinite(p.radius()) || !Double.isFinite(p.depth()) || p.radius() < 0) {
                throw new IllegalArgumentException("Profile points need a radius of 0 or more");
            }
        }
        this.profile = List.copyOf(profile);
        this.openTop = openTop;
        this.openBottom = openBottom;
        if (length() <= 0) {
            throw new IllegalArgumentException("The profile has no length");
        }
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        return plan(gauge).rounds();
    }

    @Override
    public List<String> warnings(Gauge gauge) {
        return plan(gauge).warnings();
    }

    record Plan(List<Round> rounds, List<String> warnings) {}

    Plan plan(Gauge gauge) {
        double length = length();
        int n = Math.max(1, (int) Math.round(length * gauge.rowsPerInch()));

        // Each round is one row tall along the curve. It has to reach around the wider of its two
        // edges, so its stitch count comes from that edge's circumference: 2πr × stitches per inch.
        int[] wanted = new int[n];
        for (int i = 0; i < n; i++) {
            double r = Math.max(radiusAt(length * i / n), radiusAt(length * (i + 1) / n));
            wanted[i] = Math.max(MIN_STITCHES, (int) Math.round(2 * Math.PI * r * gauge.stitchesPerInch()));
        }
        if (!openTop) wanted[0] = MIN_STITCHES; // magic ring

        // A round can at most double or halve the one before. Anything steeper is smoothed,
        // which keeps the fabric from ruffling (too many stitches) or puckering (too few).
        List<Integer> counts = new ArrayList<>();
        List<Integer> ruffles = new ArrayList<>();
        List<Integer> puckers = new ArrayList<>();
        counts.add(wanted[0]);
        for (int i = 1; i < n; i++) {
            int previous = counts.get(i - 1);
            int count = Math.max((previous + 1) / 2, Math.min(2 * previous, wanted[i]));
            if (count - wanted[i] < -1) ruffles.add(i + 1);  // off by more than rounding
            if (count - wanted[i] > 1) puckers.add(i + 1);
            counts.add(count);
        }

        // A closed bottom has to get small enough to pull shut
        int added = 0;
        if (!openBottom) {
            while (counts.get(counts.size() - 1) > CLOSE_WITHIN) {
                int last = counts.get(counts.size() - 1);
                counts.add(Math.max(MIN_STITCHES, (last + 1) / 2));
                added++;
            }
        }

        List<Round> rounds = new ArrayList<>();
        int first = counts.get(0);
        rounds.add(new Round(1, openTop
                ? "Ch " + first + " and join with a sl st into a ring (don't twist it), sc in each ch around"
                : "6 sc in magic ring", first));
        for (int i = 1; i < counts.size(); i++) {
            rounds.add(new Round(i + 1, Stitches.change(counts.get(i - 1), counts.get(i)), counts.get(i)));
        }
        int last = counts.get(counts.size() - 1);
        rounds.add(Round.note(openBottom
                ? "Fasten off, leaving a long tail. The bottom stays open for sewing."
                : "Stuff, then fasten off and close the remaining " + last + " sts."));

        List<String> warnings = new ArrayList<>();
        warnings.addAll(describe(ruffles, "ruffling"));
        warnings.addAll(describe(puckers, "puckering"));
        if (added > 0) {
            warnings.add("Added " + added + (added == 1 ? " round" : " rounds")
                    + " at the end so the bottom can close.");
        }
        return new Plan(rounds, warnings);
    }

    // [4, 5, 6, 9] -> "Rounds 4–6 were smoothed to avoid ruffling.", "Round 9 was smoothed to avoid ruffling."
    static List<String> describe(List<Integer> roundNumbers, String problem) {
        List<String> lines = new ArrayList<>();
        int i = 0;
        while (i < roundNumbers.size()) {
            int start = roundNumbers.get(i);
            int end = start;
            while (i + 1 < roundNumbers.size() && roundNumbers.get(i + 1) == end + 1) {
                end = roundNumbers.get(++i);
            }
            lines.add(start == end
                    ? "Round " + start + " was smoothed to avoid " + problem + "."
                    : "Rounds " + start + "–" + end + " were smoothed to avoid " + problem + ".");
            i++;
        }
        return lines;
    }

    // Length of the outline, measured along the curve
    private double length() {
        double total = 0;
        for (int i = 1; i < profile.size(); i++) total += distance(profile.get(i - 1), profile.get(i));
        return total;
    }

    // Radius at a distance `s` along the curve from the top
    private double radiusAt(double s) {
        double walked = 0;
        for (int i = 1; i < profile.size(); i++) {
            Point a = profile.get(i - 1);
            Point b = profile.get(i);
            double step = distance(a, b);
            if (walked + step >= s && step > 0) {
                double t = (s - walked) / step;
                return a.radius() + t * (b.radius() - a.radius());
            }
            walked += step;
        }
        return profile.get(profile.size() - 1).radius();
    }

    private static double distance(Point a, Point b) {
        return Math.hypot(b.radius() - a.radius(), b.depth() - a.depth());
    }
}

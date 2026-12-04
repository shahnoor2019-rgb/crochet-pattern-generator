package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import static org.junit.jupiter.api.Assertions.*;

class CustomShapeTest {
    private final Gauge gauge = new Gauge(4, 4);

    private static List<CustomShape.Point> points(double... radiusDepth) {
        List<CustomShape.Point> points = new ArrayList<>();
        for (int i = 0; i < radiusDepth.length; i += 2) points.add(new CustomShape.Point(radiusDepth[i], radiusDepth[i + 1]));
        return points;
    }

    private static List<Round> stitched(List<Round> rounds) {
        return rounds.stream().filter(r -> !r.isNote()).toList();
    }

    // A half circle of radius r, drawn top to bottom
    private static List<CustomShape.Point> halfCircle(double r, int segments) {
        List<CustomShape.Point> points = new ArrayList<>();
        for (int i = 0; i <= segments; i++) {
            double t = Math.PI * i / segments;
            points.add(new CustomShape.Point(r * Math.sin(t), r - r * Math.cos(t)));
        }
        return points;
    }

    @Test
    void circleProfileGivesAboutTheSamePatternAsSphere() {
        List<Round> custom = stitched(new CustomShape(halfCircle(1.5, 64), false, false).generate(gauge));
        List<Round> sphere = new Sphere(3).generate(gauge);

        assertEquals(sphere.size(), custom.size());
        for (int i = 0; i < 3; i++) assertEquals(sphere.get(i), custom.get(i)); // 6, 12, 18
        for (int i = 0; i < sphere.size(); i++) {
            assertTrue(Math.abs(sphere.get(i).stitchCount() - custom.get(i).stitchCount()) <= 6,
                    "round " + (i + 1) + ": " + custom.get(i) + " vs " + sphere.get(i));
        }
        assertEquals(6, custom.get(custom.size() - 1).stitchCount());
        assertTrue(new CustomShape(halfCircle(1.5, 64), false, false).warnings(gauge).isEmpty());
    }

    @Test
    void flatTopThenStraightSides() {
        // 1 inch flat top, then a 2 inch wall: 3 inches of curve = 12 rounds
        List<Round> rounds = new CustomShape(points(0, 0, 1, 0, 1, 2), false, true).generate(gauge);
        List<Round> stitched = stitched(rounds);
        assertEquals(12, stitched.size());
        assertEquals("Rnd 1: 6 sc in magic ring [6]", stitched.get(0).toString());
        assertEquals("Rnd 2: inc in each st [12]", stitched.get(1).toString());
        assertEquals("Rnd 3: inc x7, 5 sc [19]", stitched.get(2).toString());
        assertEquals(25, stitched.get(3).stitchCount()); // 2π × 1 inch × 4 sts/inch
        for (Round r : stitched.subList(4, 12)) assertEquals("sc in each st around", r.instruction());
        assertEquals("Fasten off, leaving a long tail. The bottom stays open for sewing.",
                rounds.get(rounds.size() - 1).toString());
    }

    @Test
    void tooSteepIsSmoothedWithAWarning() {
        // At 8 sts but only 4 rows per inch, a flat top wants to grow faster than doubling
        Gauge loose = new Gauge(8, 4);
        CustomShape tube = new CustomShape(points(0, 0, 1, 0, 1, 2), false, true);
        List<Round> stitched = stitched(tube.generate(loose));
        assertEquals(List.of(6, 12, 24, 48, 50), stitched.subList(0, 5).stream().map(Round::stitchCount).toList());
        assertEquals(List.of("Rounds 2–4 were smoothed to avoid ruffling."), tube.warnings(loose));
    }

    @Test
    void openTopStartsWithAChainRing() {
        List<Round> rounds = stitched(new CustomShape(points(1, 0, 1, 1), true, true).generate(gauge));
        assertEquals(4, rounds.size());
        assertTrue(rounds.get(0).instruction().startsWith("Ch 25 and join with a sl st into a ring"));
        assertTrue(rounds.stream().allMatch(r -> r.stitchCount() == 25));
    }

    @Test
    void closedBottomGetsExtraRoundsToClose() {
        // Ends 2 inches wide but marked closed: 25 -> 13 -> 7 sts
        CustomShape cup = new CustomShape(points(0, 0, 1, 0, 1, 1), false, false);
        List<Round> rounds = cup.generate(gauge);
        assertEquals(7, stitched(rounds).get(stitched(rounds).size() - 1).stitchCount());
        assertEquals("Stuff, then fasten off and close the remaining 7 sts.", rounds.get(rounds.size() - 1).toString());
        assertEquals(List.of("Added 2 rounds at the end so the bottom can close."), cup.warnings(gauge));
    }

    @Test
    void anyDrawnProfileStaysWithinCrochetLimits() {
        Random random = new Random(42);
        for (int trial = 0; trial < 200; trial++) {
            List<CustomShape.Point> points = new ArrayList<>();
            points.add(new CustomShape.Point(0, 0));
            for (int k = 1; k <= 5; k++) points.add(new CustomShape.Point(random.nextDouble() * 3, k * random.nextDouble()));
            points.add(new CustomShape.Point(0, 6));
            Gauge g = new Gauge(2 + random.nextInt(8), 2 + random.nextInt(8));
            List<Round> rounds = stitched(new CustomShape(points, false, false).generate(g));
            for (int i = 1; i < rounds.size(); i++) {
                assertTrue(Stitches.canChange(rounds.get(i - 1).stitchCount(), rounds.get(i).stitchCount()));
            }
            assertTrue(rounds.get(rounds.size() - 1).stitchCount() <= 12);
        }
    }

    @Test
    void groupsSmoothedRoundsIntoRanges() {
        assertEquals(List.of("Rounds 4–6 were smoothed to avoid ruffling.", "Round 9 was smoothed to avoid ruffling."),
                CustomShape.describe(List.of(4, 5, 6, 9), "ruffling"));
    }

    @Test
    void rejectsBadProfiles() {
        assertThrows(IllegalArgumentException.class, () -> new CustomShape(points(0, 0), false, false));
        assertThrows(IllegalArgumentException.class, () -> new CustomShape(points(0, 0, -1, 1), false, false));
        assertThrows(IllegalArgumentException.class, () -> new CustomShape(points(1, 1, 1, 1), false, false));
    }
}

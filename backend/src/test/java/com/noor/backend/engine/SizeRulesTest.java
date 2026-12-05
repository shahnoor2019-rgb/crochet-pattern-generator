package com.noor.backend.engine;

import com.noor.backend.api.GenerateRequest;
import com.noor.backend.api.ShapeFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

class SizeRulesTest {

    private static final Gauge WORSTED = new Gauge(5.25, 5.75);
    private static final Gauge CHUNKY = new Gauge(1.75, 1.75);
    private static final Gauge EVEN = new Gauge(4, 4);

    static Stream<String> kinds() {
        return SizeRules.all().keySet().stream().filter(k -> !k.equals("custom"));
    }

    // Library kinds are sent with a basic type; the basic shapes are their own type
    private static String typeOf(String kind) {
        return List.of("circle", "sphere", "halfSphere", "oval", "cylinder", "cone", "rectangle").contains(kind)
                ? kind : "circle";
    }

    private static List<Round> crochet(String kind, double width, double height, Gauge g) {
        var part = new GenerateRequest.PartInput("part", typeOf(kind), width, height, kind);
        return ShapeFactory.create(part).generate(g).stream().filter(r -> !r.isNote()).toList();
    }

    @ParameterizedTest
    @MethodSource("kinds")
    void theSmallestSizeReallyHasTheStitchesAndRowsTheRuleNeeds(String kind) {
        for (Gauge g : List.of(WORSTED, CHUNKY, EVEN)) {
            SizeRules.Rule rule = SizeRules.all().get(kind);
            SizeRules.Limits l = SizeRules.limits(rule, g);
            double w = l.minWidth();
            double h = l.minHeight() > 0 ? l.minHeight() : l.minWidth();
            assertFalse(SizeRules.tooSmall(rule, w, h, g), kind + " at its own minimum");

            List<Round> rounds = crochet(kind, w, h, g);
            int widest = rounds.stream().mapToInt(Round::stitchCount).max().orElse(0);
            if (rule.across() == SizeRules.Across.AROUND) {
                assertTrue(widest >= rule.minStitches(), kind + ": widest round " + widest + " < " + rule.minStitches());
            }
            if (rule.height() == SizeRules.Height.ROWS) {
                assertTrue(rounds.size() >= rule.minRows(), kind + ": " + rounds.size() + " rows < " + rule.minRows());
            }
        }
    }

    @ParameterizedTest
    @MethodSource("kinds")
    void oneStepSmallerIsTooSmall(String kind) {
        SizeRules.Rule rule = SizeRules.all().get(kind);
        SizeRules.Limits l = SizeRules.limits(rule, WORSTED);
        double h = l.minHeight() > 0 ? l.minHeight() : l.minWidth();
        if (rule.eitherSide() || rule.minStitches() == 0) {
            assertTrue(SizeRules.tooSmall(rule, h - l.heightStep(), h - l.heightStep(), WORSTED), kind);
        } else {
            assertTrue(SizeRules.tooSmall(rule, l.minWidth() - l.widthStep(), h, WORSTED), kind + " narrower");
        }
        if (rule.height() == SizeRules.Height.ROWS && !rule.eitherSide()) {
            assertTrue(SizeRules.tooSmall(rule, l.minWidth() + 1, l.minHeight() - l.heightStep(), WORSTED), kind + " shorter");
        }
    }

    @Test
    void aSphereNeedsThreeIncreaseRoundsSoItsMinimumDependsOnGauge() {
        // 18 stitches around: 18 / (pi * spi)
        SizeRules.Limits even = SizeRules.limits(SizeRules.all().get("sphere"), EVEN);
        assertEquals(18 / (Math.PI * 4), even.minWidth(), 0.001);
        assertEquals(even.minWidth(), even.minHeight());

        // thicker yarn, bigger minimum
        SizeRules.Limits chunky = SizeRules.limits(SizeRules.all().get("sphere"), CHUNKY);
        assertEquals(3.27, chunky.minWidth(), 0.01);
    }

    @Test
    void theMinimumSphereIsThreeIncreasesAndTwoDecreases() {
        List<Round> rounds = crochet("sphere", SizeRules.limits(SizeRules.all().get("sphere"), EVEN).minWidth(), 0, EVEN);
        assertEquals(List.of(6, 12, 18), rounds.subList(0, 3).stream().map(Round::stitchCount).toList());
        assertEquals(List.of(12, 6), rounds.subList(rounds.size() - 2, rounds.size()).stream().map(Round::stitchCount).toList());
    }

    @Test
    void conesAreAMagicRingAndTwoMoreRounds() {
        SizeRules.Limits l = SizeRules.limits(SizeRules.all().get("cone"), EVEN);
        assertEquals(0.75, l.minHeight(), 0.001); // 3 rows at 4 rows per inch
        assertEquals(3, crochet("cone", 1, l.minHeight(), EVEN).size());
    }

    @Test
    void rectanglesNeedThreeStitchesAndThreeRows() {
        SizeRules.Limits l = SizeRules.limits(SizeRules.all().get("rectangle"), EVEN);
        assertEquals(0.75, l.minWidth(), 0.001);
        assertEquals(0.75, l.minHeight(), 0.001);
        assertEquals(0.25, l.widthStep(), 0.001);
    }

    @Test
    void widthsSnapToWholeIncreaseRoundsAndHeightsToWholeRows() {
        SizeRules.Rule egg = SizeRules.all().get("eggBody");
        SizeRules.Size s = SizeRules.snap(egg, 2.7, 3.3, EVEN);
        // 2.7" around is 33.9 sts: the nearest round is 36 sts, 36 / (4 pi) = 2.865"
        assertEquals(2.865, s.width(), 0.001);
        assertEquals(3.25, s.height(), 0.001); // 13 rows
    }

    @Test
    void snappingNeverGoesBelowTheMinimum() {
        SizeRules.Rule sphere = SizeRules.all().get("sphere");
        SizeRules.Size s = SizeRules.snap(sphere, 0.2, 0.2, CHUNKY);
        assertEquals(SizeRules.limits(sphere, CHUNKY).minWidth(), s.width(), 0.001);
    }

    @Test
    void flatOvalsTakeTheirRowsFromTheShorterSide() {
        SizeRules.Rule nose = SizeRules.all().get("nose");
        // an upright oval eye or nose: the short side is the width
        SizeRules.Size upright = SizeRules.snap(nose, 0.3, 0.9, EVEN);
        assertEquals(0.5, upright.width(), 0.001); // 1 round = 2 rows' worth across
        assertEquals(1.0, upright.height(), 0.001); // 0.5" plus 2 sts along the chain
        SizeRules.Size wide = SizeRules.snap(nose, 0.9, 0.3, EVEN);
        assertEquals(upright.width(), wide.height(), 0.001);
        assertEquals(upright.height(), wide.width(), 0.001);
    }

    @Test
    void aBearNoseIsFineInWorstedButTooSmallInChunkyYarn() {
        SizeRules.Rule nose = SizeRules.all().get("nose");
        assertFalse(SizeRules.tooSmall(nose, 0.5, 0.35, WORSTED));
        assertTrue(SizeRules.tooSmall(nose, 0.5, 0.35, CHUNKY));
    }

    @Test
    void partsThatArentCrochetedHaveNoLimits() {
        assertNull(SizeRules.ruleFor("safetyEye", "circle"));
        assertNull(SizeRules.ruleFor("sleepyEye", "rectangle"));
        assertNull(SizeRules.ruleFor("stitchedNose", "oval"));
        assertFalse(SizeRules.tooSmall(null, 0.01, 0.01, CHUNKY));
        // an unknown kind falls back to its basic shape
        assertSame(SizeRules.all().get("oval"), SizeRules.ruleFor("somethingNew", "oval"));
    }

    @Test
    void absurdSizesAreRefused() {
        assertThrows(IllegalArgumentException.class, () -> SizeRules.requireCrochetable("Body", 500, 500, WORSTED));
        assertDoesNotThrow(() -> SizeRules.requireCrochetable("Body", 20, 20, WORSTED));
    }

    @Test
    void yardageCountsEveryStitch() {
        // 100 sts at 4 spi, 7 stitch widths of yarn each: 100 * 7 / 4 = 175 in
        List<Round> rounds = List.of(new Round(1, "x", 60), new Round(2, "x", 40), Round.note("stuff it"));
        assertEquals(175 / 36.0, SizeRules.yards(rounds, EVEN), 1e-9);
    }
}

package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

// Parts that are finished, bought or embroidered rather than just worked in rounds
class FinishingTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void noteIsPrintedAsPlainText() {
        Round note = Round.note("Stuff lightly.");
        assertTrue(note.isNote());
        assertEquals("Stuff lightly.", note.toString());
        assertFalse(new Round(1, "6 sc in magic ring", 6).isNote());
    }

    @Test
    void annotatedAddsStepsAroundTheShape() {
        List<Round> rounds = new Annotated(new Circle(1), List.of("Use black yarn."), List.of("Sew on flat."))
                .generate(gauge);
        assertEquals("Use black yarn.", rounds.get(0).toString());
        assertEquals("Rnd 1: 6 sc in magic ring [6]", rounds.get(1).toString());
        assertEquals("Sew on flat.", rounds.get(rounds.size() - 1).toString());
        assertEquals(new Circle(1).generate(gauge).size() + 2, rounds.size());
    }

    @Test
    void flatEarFoldsAndJoinsAcrossHalfTheStitches() {
        // 1.5 inch circle = 18 sts, so 9 sts across once folded
        List<Round> rounds = new FlatEar(1.5).generate(gauge);
        assertEquals("Rnd 3: (1 sc, inc) x6 [18]", rounds.get(2).toString());
        assertEquals("Fold in half. Working through both layers, sc across (9 sts).", rounds.get(3).toString());
        assertTrue(rounds.get(4).isNote());
    }

    @Test
    void safetyEyesAreSizedInMillimetersAndNotCrocheted() {
        SafetyEyes eyes = new SafetyEyes(0.35);
        assertEquals(9, eyes.millimeters());
        assertEquals(6, new SafetyEyes(0.24).millimeters());
        assertEquals(12, new SafetyEyes(0.47).millimeters());
        List<Round> steps = eyes.generate(gauge);
        assertTrue(steps.stream().allMatch(Round::isNote));
        assertTrue(steps.get(0).toString().contains("9 mm safety eye"));
    }

    @Test
    void sleepyEyeIsEmbroideryOnly() {
        List<Round> steps = new EmbroideredEye(0.75).generate(gauge);
        assertTrue(steps.stream().allMatch(Round::isNote));
        assertTrue(steps.stream().anyMatch(s -> s.toString().contains("3 sts away")));
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new SafetyEyes(0));
        assertThrows(IllegalArgumentException.class, () -> new EmbroideredEye(-1));
    }
}

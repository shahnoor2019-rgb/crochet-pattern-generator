package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class CircleTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void firstRoundIsMagicRing() {
        List<Round> rounds = new Circle(4).generate(gauge);
        assertEquals("Rnd 1: 6 sc in magic ring [6]", rounds.get(0).toString());
    }

    @Test
    void eachRoundAddsSixStitches() {
        List<Round> rounds = new Circle(4).generate(gauge);
        for (int i = 1; i < rounds.size(); i++) {
            assertEquals(6, rounds.get(i).stitchCount() - rounds.get(i - 1).stitchCount());
        }
    }

    @Test
    void fourInchCircleHasEightRounds() {
        // pi * 4in * 4 st/in ≈ 50 stitches -> nearest multiple of 6 is 48 -> 8 rounds
        List<Round> rounds = new Circle(4).generate(gauge);
        assertEquals(8, rounds.size());
        assertEquals(48, rounds.get(rounds.size() - 1).stitchCount());
    }

    @Test
    void tinyCircleStillHasOneRound() {
        assertEquals(1, new Circle(0.1).generate(gauge).size());
    }

    @Test
    void rejectsNonPositiveDiameter() {
        assertThrows(IllegalArgumentException.class, () -> new Circle(0));
    }
}
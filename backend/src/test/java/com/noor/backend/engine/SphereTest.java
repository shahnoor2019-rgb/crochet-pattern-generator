package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class SphereTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void startsWithMagicRing() {
        List<Round> rounds = new Sphere(3).generate(gauge);
        assertEquals("Rnd 1: 6 sc in magic ring [6]", rounds.get(0).toString());
    }

    @Test
    void endsWithSixStitches() {
        List<Round> rounds = new Sphere(3).generate(gauge);
        assertEquals(6, rounds.get(rounds.size() - 1).stitchCount());
    }

    @Test
    void stitchCountChangesByZeroOrSixEachRound() {
        List<Round> rounds = new Sphere(3).generate(gauge);
        for (int i = 1; i < rounds.size(); i++) {
            int change = Math.abs(rounds.get(i).stitchCount() - rounds.get(i - 1).stitchCount());
            assertTrue(change == 0 || change == 6, "Bad change at round " + (i + 1));
        }
    }

    @Test
    void threeInchSphereHasExpectedShape() {
        // widest = 36 sts (6 inc rounds), 19 rows tall -> 6 inc + 8 even + 5 dec = 19 rounds
        List<Round> rounds = new Sphere(3).generate(gauge);
        assertEquals(19, rounds.size());
        int widest = rounds.stream().mapToInt(Round::stitchCount).max().orElse(0);
        assertEquals(36, widest);
    }

    @Test
    void rejectsNonPositiveDiameter() {
        assertThrows(IllegalArgumentException.class, () -> new Sphere(-1));
    }
}
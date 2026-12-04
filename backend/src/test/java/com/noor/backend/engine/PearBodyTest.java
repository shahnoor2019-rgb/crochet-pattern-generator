package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class PearBodyTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void threeByFourInchPear() {
        // shoulders 24 sts, hips 36 sts; 21 rows: 4 inc + 3 even + 3 widening + 6 even + 5 dec
        List<Round> rounds = new PearBody(3, 4).generate(gauge);
        assertEquals(21, rounds.size());
        assertEquals(24, rounds.get(3).stitchCount());
        assertEquals(24, rounds.get(5).stitchCount());
        assertEquals(36, rounds.stream().mapToInt(Round::stitchCount).max().orElseThrow());
        assertEquals("Rnd 21: dec x6 [6]", rounds.get(20).toString());
    }

    @Test
    void widerAtTheBottomThanTheTop() {
        List<Round> rounds = new PearBody(3, 4).generate(gauge);
        int top = rounds.get(rounds.size() / 4).stitchCount();
        int bottom = rounds.get(rounds.size() * 3 / 4).stitchCount();
        assertTrue(bottom > top);
    }

    @Test
    void changesByAtMostSixPerRound() {
        List<Round> rounds = new PearBody(4, 5).generate(gauge);
        for (int i = 1; i < rounds.size(); i++) {
            assertTrue(Math.abs(rounds.get(i).stitchCount() - rounds.get(i - 1).stitchCount()) <= 6);
        }
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new PearBody(0, 3));
    }
}

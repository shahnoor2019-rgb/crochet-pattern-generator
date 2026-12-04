package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class LimbTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void oneByTwoInchArm() {
        // 12 sts around (2 increase rounds), 8 rows long minus 1 for the rounded end -> 7 even rounds
        List<Round> rounds = new Limb(1, 2).generate(gauge);
        assertEquals(9, rounds.size());
        assertEquals("Rnd 1: 6 sc in magic ring [6]", rounds.get(0).toString());
        assertEquals("Rnd 9: sc in each st around [12]", rounds.get(8).toString());
    }

    @Test
    void staysOpenAndNeverDecreases() {
        List<Round> rounds = new Limb(1.5, 3).generate(gauge);
        for (int i = 1; i < rounds.size(); i++) {
            assertTrue(rounds.get(i).stitchCount() >= rounds.get(i - 1).stitchCount());
        }
    }

    @Test
    void alwaysHasAtLeastOneEvenRound() {
        List<Round> rounds = new Limb(2, 0.1).generate(gauge);
        assertEquals(rounds.get(rounds.size() - 2).stitchCount(), rounds.get(rounds.size() - 1).stitchCount());
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new Limb(0, 2));
        assertThrows(IllegalArgumentException.class, () -> new Limb(1, 0));
    }
}

package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ConeTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void twoByFourInchCone() {
        // 4in * 4 rows = 16 rounds; base 24 sts -> 3 increase rounds spread out
        List<Round> rounds = new Cone(2, 4).generate(gauge);
        assertEquals(16, rounds.size());
        assertEquals(24, rounds.get(rounds.size() - 1).stitchCount());
    }

    @Test
    void startsAtTipWithMagicRing() {
        List<Round> rounds = new Cone(2, 4).generate(gauge);
        assertEquals("Rnd 1: 6 sc in magic ring [6]", rounds.get(0).toString());
    }

    @Test
    void neverGrowsByMoreThanSix() {
        List<Round> rounds = new Cone(2, 4).generate(gauge);
        for (int i = 1; i < rounds.size(); i++) {
            int change = rounds.get(i).stitchCount() - rounds.get(i - 1).stitchCount();
            assertTrue(change == 0 || change == 6);
        }
    }

    @Test
    void oneRoundConeIsJustAMagicRing() {
        assertEquals(1, new Cone(2, 0.1).generate(gauge).size());
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new Cone(0, 2));
    }
}
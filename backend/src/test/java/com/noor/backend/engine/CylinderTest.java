package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class CylinderTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void twoByThreeInchCylinder() {
        // base: 24 sts (4 rounds), walls: 3in * 4 rows = 12 rounds -> 16 total
        List<Round> rounds = new Cylinder(2, 3).generate(gauge);
        assertEquals(16, rounds.size());
        assertEquals(24, rounds.get(rounds.size() - 1).stitchCount());
    }

    @Test
    void firstWallRoundIsBackLoop() {
        List<Round> rounds = new Cylinder(2, 3).generate(gauge);
        assertEquals("BLO sc in each st around", rounds.get(4).instruction());
    }

    @Test
    void wallsKeepTheSameStitchCount() {
        List<Round> rounds = new Cylinder(2, 3).generate(gauge);
        for (int i = 4; i < rounds.size(); i++) {
            assertEquals(24, rounds.get(i).stitchCount());
        }
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new Cylinder(2, 0));
        assertThrows(IllegalArgumentException.class, () -> new Cylinder(0, 2));
    }
}
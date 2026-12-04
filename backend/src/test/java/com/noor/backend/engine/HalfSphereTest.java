package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class HalfSphereTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void threeInchDomeNeverDecreases() {
        // widest 36 sts (6 inc rounds), 9 rows -> 6 inc + 3 even
        List<Round> rounds = new HalfSphere(3).generate(gauge);
        assertEquals(9, rounds.size());
        assertEquals(36, rounds.get(rounds.size() - 1).stitchCount());
        for (int i = 1; i < rounds.size(); i++) {
            assertTrue(rounds.get(i).stitchCount() >= rounds.get(i - 1).stitchCount());
        }
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new HalfSphere(0));
    }
}
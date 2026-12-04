package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class OvalTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void twoByFourInchOval() {
        // widest 24 sts (4 inc rounds), 19 rows -> 4 inc + 12 even + 3 dec
        List<Round> rounds = new Oval(2, 4).generate(gauge);
        assertEquals(19, rounds.size());
        assertEquals(24, rounds.stream().mapToInt(Round::stitchCount).max().orElse(0));
        assertEquals(6, rounds.get(rounds.size() - 1).stitchCount());
    }

    @Test
    void equalSidesMatchASphere() {
        assertEquals(new Sphere(3).generate(gauge).size(), new Oval(3, 3).generate(gauge).size());
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new Oval(0, 2));
    }
}
package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class FlatOvalTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void twoByOneInchOvalIsWorkedAroundAChain() {
        // 1 inch of straight sides = 4 sts; 2 increase rounds for a 1 inch height
        List<Round> rounds = new FlatOval(2, 1, 0).generate(gauge);
        assertEquals(2, rounds.size());
        assertEquals("Rnd 1: Ch 7, sc in 2nd ch from hook, sc in next 4, 3 sc in last ch; "
                + "working along the other side of the chain, sc in next 4, 2 sc in last ch [14]",
                rounds.get(0).toString());
        assertEquals("Rnd 2: inc, sc in next 4, inc x3, sc in next 4, inc x2 [20]", rounds.get(1).toString());
    }

    @Test
    void laterRoundsAddSixAtTheEnds() {
        // Rnd 3 works 2 + 4 + 6 + 4 + 4 = 20 sts and makes 26
        Round third = new FlatOval(3, 1.5, 0).generate(gauge).get(2);
        assertEquals("(1 sc, inc), sc in next 6, (1 sc, inc) x3, sc in next 6, (1 sc, inc) x2", third.instruction());
        assertEquals(2 * 6 + 18, third.stitchCount());
    }

    @Test
    void depthAddsEvenRounds() {
        List<Round> rounds = new FlatOval(2, 1, 0.5).generate(gauge);
        assertEquals(4, rounds.size());
        assertEquals("Rnd 4: sc in each st around [20]", rounds.get(3).toString());
    }

    @Test
    void roundOvalHasNoStraightSides() {
        Round first = new FlatOval(0.5, 0.5, 0).generate(gauge).get(0);
        assertEquals("Ch 3, sc in 2nd ch from hook, 3 sc in last ch; "
                + "working along the other side of the chain, 2 sc in last ch", first.instruction());
        assertEquals(6, first.stitchCount());
    }

    @Test
    void tallOvalIsWorkedTheSameAsWide() {
        assertEquals(new FlatOval(2, 1, 0).generate(gauge), new FlatOval(1, 2, 0).generate(gauge));
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new FlatOval(0, 1, 0));
        assertThrows(IllegalArgumentException.class, () -> new FlatOval(1, 1, -1));
    }
}

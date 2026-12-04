package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static org.junit.jupiter.api.Assertions.*;

class StitchesTest {

    @Test
    void examples() {
        assertEquals("(4 sc, inc) x6", Stitches.change(30, 36));
        assertEquals("(3 sc, dec) x5, 3 sc", Stitches.change(28, 23));
        assertEquals("inc in each st", Stitches.change(6, 12));
        assertEquals("dec x6", Stitches.change(12, 6));
        assertEquals("9 sc, inc", Stitches.change(10, 11));
        assertEquals("inc x7, 5 sc", Stitches.change(12, 19));
        assertEquals("sc in each st around", Stitches.change(23, 23));
    }

    @Test
    void matchesTheWordingTheBasicShapesAlwaysUsed() {
        assertEquals("(1 sc, inc) x6", Stitches.change(12, 18));
        assertEquals("(5 sc, dec) x6", Stitches.change(42, 36));
    }

    @Test
    void rejectsMoreThanDoublingOrHalving() {
        assertThrows(IllegalArgumentException.class, () -> Stitches.change(6, 13));
        assertThrows(IllegalArgumentException.class, () -> Stitches.change(13, 6));
        assertThrows(IllegalArgumentException.class, () -> Stitches.change(0, 6));
    }

    // "(a sc, inc) xk, b sc" -> stitches worked into and stitches made
    private static final Pattern ROUND = Pattern.compile(
            "(?:\\((\\d+) sc, (inc|dec)\\) x(\\d+)|(?:(\\d+) sc, )?(inc|dec)(?: x(\\d+))?)(?:, (\\d+) sc)?");

    private static int[] simulate(String instruction, int from) {
        if (instruction.equals("sc in each st around")) return new int[] {from, from};
        if (instruction.equals("inc in each st")) return new int[] {from, 2 * from};
        Matcher m = ROUND.matcher(instruction);
        assertTrue(m.matches(), instruction);
        int plain = Integer.parseInt(m.group(1) != null ? m.group(1) : m.group(4) != null ? m.group(4) : "0");
        String change = m.group(2) != null ? m.group(2) : m.group(5);
        String times = m.group(3) != null ? m.group(3) : m.group(6);
        int repeats = times != null ? Integer.parseInt(times) : 1;
        int leftover = m.group(7) != null ? Integer.parseInt(m.group(7)) : 0;
        boolean inc = change.equals("inc");
        int worked = repeats * (plain + (inc ? 1 : 2)) + leftover;
        int made = repeats * (plain + (inc ? 2 : 1)) + leftover;
        return new int[] {worked, made};
    }

    @Test
    void everyAllowedChangeWorksEveryStitchAndEndsOnTheRightCount() {
        for (int from = 1; from <= 80; from++) {
            for (int to = (from + 1) / 2; to <= 2 * from; to++) {
                int[] result = simulate(Stitches.change(from, to), from);
                assertEquals(from, result[0], from + " -> " + to);
                assertEquals(to, result[1], from + " -> " + to);
            }
        }
    }
}

package com.noor.backend.engine;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class RectangleTest {
    private final Gauge gauge = new Gauge(4, 4);

    @Test
    void twoByOneInchRectangle() {
        // 2in * 4 st = 8 sts wide, 1in * 4 rows = 4 rows
        List<Round> rows = new Rectangle(2, 1).generate(gauge);
        assertEquals(4, rows.size());
        assertEquals("Row 1: Ch 9, sc in 2nd ch from hook and in each ch across [8]", rows.get(0).toString());
        rows.forEach(r -> assertEquals(8, r.stitchCount()));
    }

    @Test
    void rejectsBadSizes() {
        assertThrows(IllegalArgumentException.class, () -> new Rectangle(2, 0));
    }
}
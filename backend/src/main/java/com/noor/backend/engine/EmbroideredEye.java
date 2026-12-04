package com.noor.backend.engine;

import java.util.List;

// A closed "sleepy" eye: a curved line embroidered on top of the crochet, no rounds
public class EmbroideredEye implements Shape {
    private final double widthInches;

    public EmbroideredEye(double widthInches) {
        if (widthInches <= 0) {
            throw new IllegalArgumentException("Width must be positive");
        }
        this.widthInches = widthInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int across = Math.max(2, (int) Math.round(widthInches * gauge.stitchesPerInch()));
        return List.of(
                Round.note("Embroidered, not crocheted: use black yarn or embroidery floss."),
                Round.note("Bring the needle up at one corner of the eye and down " + across
                        + " sts away to make a line."),
                Round.note("Pull 2 or 3 tiny stitches over the line to bend it into a gentle downward curve."),
                Round.note("Optional: add 2 or 3 short lashes below the curve."),
                Round.note("Embroider before stuffing so the knots stay hidden inside."));
    }
}

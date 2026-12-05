package com.noor.backend.engine;

import java.util.List;

// A small nose or mouth stitched on top of the crochet instead of crocheted: the usual choice
// when the yarn is too thick to crochet something that small
public class EmbroideredNose implements Shape {
    private final double widthInches;
    private final double heightInches;

    public EmbroideredNose(double widthInches, double heightInches) {
        if (widthInches <= 0 || heightInches <= 0) {
            throw new IllegalArgumentException("Width and height must be positive");
        }
        this.widthInches = widthInches;
        this.heightInches = heightInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int across = Math.max(1, (int) Math.round(widthInches * gauge.stitchesPerInch()));
        int down = Math.max(1, (int) Math.round(heightInches * gauge.rowsPerInch()));
        return List.of(
                Round.note("Embroidered, not crocheted: use black or dark brown yarn or embroidery floss."),
                Round.note("Satin stitch a small triangle about " + across + " sts wide and " + down
                        + (down == 1 ? " round" : " rounds") + " tall: work straight stitches side by side, "
                        + "each one a little shorter than the last."),
                Round.note("Embroider before stuffing so the knots stay hidden inside."));
    }
}

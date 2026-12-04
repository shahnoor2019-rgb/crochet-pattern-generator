package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class Rectangle implements Shape {
    private final double widthInches;
    private final double heightInches;

    public Rectangle(double widthInches, double heightInches) {
        if (widthInches <= 0 || heightInches <= 0) {
            throw new IllegalArgumentException("Width and height must be positive");
        }
        this.widthInches = widthInches;
        this.heightInches = heightInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int stitches = Math.max(1, (int) Math.round(widthInches * gauge.stitchesPerInch()));
        int rows = Math.max(1, (int) Math.round(heightInches * gauge.rowsPerInch()));

        List<Round> result = new ArrayList<>();
        result.add(new Round(1, "Ch " + (stitches + 1) + ", sc in 2nd ch from hook and in each ch across",
                stitches, "Row"));
        for (int r = 2; r <= rows; r++) {
            result.add(new Round(r, "Ch 1, turn, sc in each st across", stitches, "Row"));
        }
        return result;
    }
}
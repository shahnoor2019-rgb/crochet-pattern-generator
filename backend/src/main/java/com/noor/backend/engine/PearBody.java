package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

// A body that's narrow at the shoulders and wide at the bottom, worked from the top down:
// increase to the shoulders, a few even rounds, slowly widen to the hips, then close a flat-ish bottom.
public class PearBody implements Shape {
    private final double widthInches;
    private final double heightInches;

    public PearBody(double widthInches, double heightInches) {
        if (widthInches <= 0 || heightInches <= 0) {
            throw new IllegalArgumentException("Width and height must be positive");
        }
        this.widthInches = widthInches;
        this.heightInches = heightInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int hips = Math.max(3, (int) Math.round(Math.PI * widthInches * gauge.stitchesPerInch() / 6.0));
        int shoulders = Math.max(2, Math.min(hips - 1, (int) Math.round(hips * 0.65)));

        // Rows over the curved surface, a bit more than the straight height
        int totalRows = (int) Math.round(heightInches * 1.3 * gauge.rowsPerInch());
        int widening = 2 * (hips - shoulders) - 1; // an increase every other round, ending on one
        int closing = hips - 1;
        int spare = Math.max(2, totalRows - shoulders - widening - closing);
        int shoulderRounds = Math.max(1, spare / 3);
        int hipRounds = Math.max(1, spare - shoulderRounds);

        List<Round> rounds = new ArrayList<>();
        int n = 1;
        for (int i = 1; i <= shoulders; i++) {
            rounds.add(Circle.increaseRound(n++));
        }
        int stitches = 6 * shoulders;
        for (int i = 0; i < shoulderRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", stitches));
        }
        while (stitches < 6 * hips) {
            rounds.add(Cone.increaseFrom(n++, stitches));
            stitches += 6;
            if (stitches < 6 * hips) rounds.add(new Round(n++, "sc in each st around", stitches));
        }
        for (int i = 0; i < hipRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", stitches));
        }
        for (int m = hips - 1; m >= 1; m--) {
            rounds.add(Sphere.decreaseRound(n++, m));
        }
        return rounds;
    }
}

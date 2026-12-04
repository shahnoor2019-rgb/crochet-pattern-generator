package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class Cone implements Shape {
    private final double baseDiameterInches;
    private final double heightInches;

    public Cone(double baseDiameterInches, double heightInches) {
        if (baseDiameterInches <= 0 || heightInches <= 0) {
            throw new IllegalArgumentException("Base diameter and height must be positive");
        }
        this.baseDiameterInches = baseDiameterInches;
        this.heightInches = heightInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int targetStitches = Math.max(6,
                (int) Math.round(Math.PI * baseDiameterInches * gauge.stitchesPerInch() / 6.0) * 6);
        int totalRounds = Math.max(1, (int) Math.round(heightInches * gauge.rowsPerInch()));

        // Each increase round adds 6 stitches; can't have more than the rounds available
        int increasesNeeded = Math.min((targetStitches - 6) / 6, totalRounds - 1);

        List<Round> rounds = new ArrayList<>();
        rounds.add(new Round(1, "6 sc in magic ring", 6));
        int stitches = 6;

        // Spread the increase rounds evenly across the remaining rounds
        int remaining = totalRounds - 1;
        for (int i = 1; i <= remaining; i++) {
            boolean isIncrease = (i * increasesNeeded / remaining) > ((i - 1) * increasesNeeded / remaining);
            if (isIncrease) {
                rounds.add(increaseFrom(i + 1, stitches));
                stitches += 6;
            } else {
                rounds.add(new Round(i + 1, "sc in each st around", stitches));
            }
        }
        return rounds;
    }

    // Increase from `current` stitches to `current + 6`
    static Round increaseFrom(int number, int current) {
        int m = current / 6;
        if (m == 1) return new Round(number, "inc in each st", current + 6);
        return new Round(number, "(" + (m - 1) + " sc, inc) x6", current + 6);
    }
}
package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class Circle implements Shape {
    private final double diameterInches;

    public Circle(double diameterInches) {
        if (diameterInches <= 0) {
            throw new IllegalArgumentException("Diameter must be positive");
        }
        this.diameterInches = diameterInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        // Stitches needed around the edge, rounded to a multiple of 6
        double circumference = Math.PI * diameterInches;
        int targetStitches = (int) Math.round(circumference * gauge.stitchesPerInch() / 6.0) * 6;
        int totalRounds = Math.max(1, targetStitches / 6);

        List<Round> rounds = new ArrayList<>();
        for (int n = 1; n <= totalRounds; n++) {
            rounds.add(increaseRound(n));
        }
        return rounds;
    }

    // Round n of a flat circle always has 6 * n stitches
    static Round increaseRound(int n) {
        if (n == 1) return new Round(1, "6 sc in magic ring", 6);
        return new Round(n, Stitches.change(6 * (n - 1), 6 * n), 6 * n);
    }
}
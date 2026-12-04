package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class Sphere implements Shape {
    private final double diameterInches;

    public Sphere(double diameterInches) {
        if (diameterInches <= 0) {
            throw new IllegalArgumentException("Diameter must be positive");
        }
        this.diameterInches = diameterInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        // Widest round: stitches around the middle, rounded to a multiple of 6
        int targetStitches = (int) Math.round(Math.PI * diameterInches * gauge.stitchesPerInch() / 6.0) * 6;
        int widestRound = Math.max(2, targetStitches / 6);

        // Rounds needed to go from top to bottom (half the circumference)
        int totalRows = (int) Math.round(Math.PI * diameterInches / 2 * gauge.rowsPerInch());
        int decreaseRounds = widestRound - 1;
        int evenRounds = Math.max(1, totalRows - widestRound - decreaseRounds);

        List<Round> rounds = new ArrayList<>();
        int n = 1;

        // 1. Increase rounds (same as a circle)
        for (int i = 1; i <= widestRound; i++) {
            rounds.add(Circle.increaseRound(n++));
        }
        // 2. Even rounds
        for (int i = 0; i < evenRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", 6 * widestRound));
        }
        // 3. Decrease rounds (mirror of the increases)
        for (int m = widestRound - 1; m >= 1; m--) {
            rounds.add(decreaseRound(n++, m));
        }
        return rounds;
    }

    // Decrease from 6*(m+1) stitches down to 6*m
    static Round decreaseRound(int number, int m) {
        if (m == 1) return new Round(number, "dec x6", 6);
        return new Round(number, "(" + (m - 1) + " sc, dec) x6", 6 * m);
    }
}
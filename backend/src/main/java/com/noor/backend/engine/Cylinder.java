package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class Cylinder implements Shape {
    private final double diameterInches;
    private final double heightInches;

    public Cylinder(double diameterInches, double heightInches) {
        if (diameterInches <= 0 || heightInches <= 0) {
            throw new IllegalArgumentException("Diameter and height must be positive");
        }
        this.diameterInches = diameterInches;
        this.heightInches = heightInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int targetStitches = (int) Math.round(Math.PI * diameterInches * gauge.stitchesPerInch() / 6.0) * 6;
        int baseRounds = Math.max(1, targetStitches / 6);
        int stitches = 6 * baseRounds;
        int wallRounds = Math.max(1, (int) Math.round(heightInches * gauge.rowsPerInch()));

        List<Round> rounds = new ArrayList<>();
        int n = 1;

        // 1. Flat base
        for (int i = 1; i <= baseRounds; i++) {
            rounds.add(Circle.increaseRound(n++));
        }
        // 2. Walls (first round in back loops for a sharp edge)
        rounds.add(new Round(n++, "BLO sc in each st around", stitches));
        for (int i = 1; i < wallRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", stitches));
        }
        return rounds;
    }
}
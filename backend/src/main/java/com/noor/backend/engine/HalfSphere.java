package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class HalfSphere implements Shape {
    private final double diameterInches;

    public HalfSphere(double diameterInches) {
        if (diameterInches <= 0) {
            throw new IllegalArgumentException("Diameter must be positive");
        }
        this.diameterInches = diameterInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int targetStitches = (int) Math.round(Math.PI * diameterInches * gauge.stitchesPerInch() / 6.0) * 6;
        int widestRound = Math.max(1, targetStitches / 6);

        // From the top of the dome down to its open edge: a quarter of the circumference
        int totalRows = (int) Math.round(Math.PI * diameterInches / 4 * gauge.rowsPerInch());
        int evenRounds = Math.max(1, totalRows - widestRound);

        List<Round> rounds = new ArrayList<>();
        int n = 1;
        for (int i = 1; i <= widestRound; i++) {
            rounds.add(Circle.increaseRound(n++));
        }
        for (int i = 0; i < evenRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", 6 * widestRound));
        }
        return rounds;
    }
}
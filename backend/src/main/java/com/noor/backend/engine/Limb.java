package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

// A tube with a rounded closed end, left open at the top: arms, legs, paws, snouts, floppy ears.
// Unlike Cylinder there's no flat base worked in back loops; the end just curves.
public class Limb implements Shape {
    private final double diameterInches;
    private final double lengthInches;

    public Limb(double diameterInches, double lengthInches) {
        if (diameterInches <= 0 || lengthInches <= 0) {
            throw new IllegalArgumentException("Diameter and length must be positive");
        }
        this.diameterInches = diameterInches;
        this.lengthInches = lengthInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int targetStitches = (int) Math.round(Math.PI * diameterInches * gauge.stitchesPerInch() / 6.0) * 6;
        int increaseRounds = Math.max(1, targetStitches / 6);
        int stitches = 6 * increaseRounds;

        // The rounded end takes up about half its increase rounds of the length
        int totalRows = (int) Math.round(lengthInches * gauge.rowsPerInch());
        int evenRounds = Math.max(1, totalRows - (int) Math.round(increaseRounds / 2.0));

        List<Round> rounds = new ArrayList<>();
        int n = 1;
        for (int i = 1; i <= increaseRounds; i++) {
            rounds.add(Circle.increaseRound(n++));
        }
        for (int i = 0; i < evenRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", stitches));
        }
        return rounds;
    }
}

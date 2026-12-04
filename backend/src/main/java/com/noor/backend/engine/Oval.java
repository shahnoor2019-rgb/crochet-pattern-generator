package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

public class Oval implements Shape {
    private final double widthInches;
    private final double lengthInches;

    public Oval(double widthInches, double lengthInches) {
        if (widthInches <= 0 || lengthInches <= 0) {
            throw new IllegalArgumentException("Width and length must be positive");
        }
        this.widthInches = widthInches;
        this.lengthInches = lengthInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        int targetStitches = (int) Math.round(Math.PI * widthInches * gauge.stitchesPerInch() / 6.0) * 6;
        int widestRound = Math.max(2, targetStitches / 6);

        // Distance from top to bottom over the surface: half the ellipse's perimeter (Ramanujan's formula)
        double a = widthInches / 2;
        double b = lengthInches / 2;
        double perimeter = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
        int totalRows = (int) Math.round(perimeter / 2 * gauge.rowsPerInch());

        int decreaseRounds = widestRound - 1;
        int evenRounds = Math.max(1, totalRows - widestRound - decreaseRounds);

        List<Round> rounds = new ArrayList<>();
        int n = 1;
        for (int i = 1; i <= widestRound; i++) {
            rounds.add(Circle.increaseRound(n++));
        }
        for (int i = 0; i < evenRounds; i++) {
            rounds.add(new Round(n++, "sc in each st around", 6 * widestRound));
        }
        for (int m = widestRound - 1; m >= 1; m--) {
            rounds.add(Sphere.decreaseRound(n++, m));
        }
        return rounds;
    }
}
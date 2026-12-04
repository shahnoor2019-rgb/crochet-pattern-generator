package com.noor.backend.engine;

import java.util.List;

// Safety eyes are bought, not crocheted, so this only gives fitting instructions
public class SafetyEyes implements Shape {
    private final int millimeters;

    public SafetyEyes(double diameterInches) {
        if (diameterInches <= 0) {
            throw new IllegalArgumentException("Diameter must be positive");
        }
        this.millimeters = (int) Math.round(diameterInches * 25.4);
    }

    public int millimeters() {
        return millimeters;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        return List.of(
                Round.note("Not crocheted: use a " + millimeters + " mm safety eye."),
                Round.note("Push the post through the fabric between two rounds and check the placement."),
                Round.note("Snap the washer onto the post from the inside before you stuff and close the piece."));
    }
}

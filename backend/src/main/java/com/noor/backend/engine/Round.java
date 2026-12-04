package com.noor.backend.engine;

public record Round(int number, String instruction, int stitchCount, String label) {

    // Most shapes are worked in rounds ("Rnd"), so that's the default
    public Round(int number, String instruction, int stitchCount) {
        this(number, instruction, stitchCount, "Rnd");
    }

    @Override
    public String toString() {
        return label + " " + number + ": " + instruction + " [" + stitchCount + "]";
    }
}
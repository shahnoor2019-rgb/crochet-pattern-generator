package com.noor.backend.engine;

public record Round(int number, String instruction, int stitchCount) {
    @Override
    public String toString() {
        return "Rnd " + number + ": " + instruction + " [" + stitchCount + "]";
    }
}
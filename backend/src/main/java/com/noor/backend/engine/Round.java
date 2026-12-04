package com.noor.backend.engine;

public record Round(int number, String instruction, int stitchCount, String label) {

    private static final String NOTE = "Note";

    // Most shapes are worked in rounds ("Rnd"), so that's the default
    public Round(int number, String instruction, int stitchCount) {
        this(number, instruction, stitchCount, "Rnd");
    }

    // A step that isn't a round of stitches: finishing, stuffing, color changes, embroidery...
    public static Round note(String text) {
        return new Round(0, text, 0, NOTE);
    }

    public boolean isNote() {
        return NOTE.equals(label);
    }

    @Override
    public String toString() {
        if (isNote()) return instruction;
        return label + " " + number + ": " + instruction + " [" + stitchCount + "]";
    }
}

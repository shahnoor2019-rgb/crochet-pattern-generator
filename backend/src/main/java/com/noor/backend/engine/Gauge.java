package com.noor.backend.engine;

public record Gauge(double stitchesPerInch, double rowsPerInch) {
    public Gauge {
        if (stitchesPerInch <= 0 || rowsPerInch <= 0) {
            throw new IllegalArgumentException("Gauge values must be positive");
        }
    }
}


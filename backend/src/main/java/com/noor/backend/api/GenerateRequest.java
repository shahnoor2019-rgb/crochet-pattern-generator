package com.noor.backend.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.List;

public record GenerateRequest(
        @NotNull @Valid GaugeInput gauge,
        @NotEmpty List<@Valid PartInput> parts) {

    public record GaugeInput(@Positive double stitchesPerInch, @Positive double rowsPerInch) {}

    // kind names a part from the library ("snout", "safetyEye"...); null or a basic type means just the shape.
    // profile is only used by drawn custom shapes (kind "custom").
    // gauge is only set when this part is made in a different yarn than the rest (e.g. a thinner
    // yarn for a small nose); otherwise the request's gauge is used.
    public record PartInput(@NotBlank String name, @NotBlank String type,
                            @Positive double diameter, Double height, String kind,
                            @Valid ProfileInput profile, @Valid GaugeInput gauge) {

        public PartInput(String name, String type, double diameter, Double height) {
            this(name, type, diameter, height, null, null, null);
        }

        public PartInput(String name, String type, double diameter, Double height, String kind) {
            this(name, type, diameter, height, kind, null, null);
        }

        public PartInput(String name, String type, double diameter, Double height, String kind, ProfileInput profile) {
            this(name, type, diameter, height, kind, profile, null);
        }

        // The height the pattern uses: given, or the same as the width
        public double heightOrDiameter() {
            return height != null && height > 0 ? height : diameter;
        }

        public PartInput resized(double newDiameter, double newHeight) {
            return new PartInput(name, type, newDiameter, height == null ? null : newHeight, kind, profile, gauge);
        }
    }

    // The right half of a side outline, top to bottom, in inches
    public record ProfileInput(@NotEmpty List<PointInput> points, boolean openTop, boolean openBottom) {}

    public record PointInput(double radius, double depth) {}
}

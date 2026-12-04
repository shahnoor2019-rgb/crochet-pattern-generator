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

    // kind names a part from the library ("snout", "safetyEye"...); null or a basic type means just the shape
    public record PartInput(@NotBlank String name, @NotBlank String type,
                            @Positive double diameter, Double height, String kind) {

        public PartInput(String name, String type, double diameter, Double height) {
            this(name, type, diameter, height, null);
        }
    }
}
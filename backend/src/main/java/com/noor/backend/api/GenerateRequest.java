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

    public record PartInput(@NotBlank String name, @NotBlank String type,
                            @Positive double diameter, Double height) {}
}
package com.noor.backend.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

// For the profile editor's live preview: one drawn shape and the gauge
public record CustomShapeRequest(@NotNull @Valid GenerateRequest.GaugeInput gauge,
                                 @NotNull @Valid GenerateRequest.ProfileInput profile) {}

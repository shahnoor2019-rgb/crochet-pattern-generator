package com.noor.backend.api;

import java.util.List;

public record GenerateResponse(List<PartPattern> parts) {

    public record PartPattern(String name, String type, int totalRounds, List<String> rounds, List<String> warnings) {}
}

package com.noor.backend.engine;

import java.util.List;

public interface Shape {
    List<Round> generate(Gauge gauge);

    // Anything the maker should know, e.g. parts of a drawn shape that had to be adjusted
    default List<String> warnings(Gauge gauge) {
        return List.of();
    }
}

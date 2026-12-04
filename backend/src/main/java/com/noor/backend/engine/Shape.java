package com.noor.backend.engine;

import java.util.List;

public interface Shape {
    List<Round> generate(Gauge gauge);
}
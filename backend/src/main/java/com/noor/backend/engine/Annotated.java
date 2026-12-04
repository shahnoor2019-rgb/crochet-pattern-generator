package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

// An existing shape with extra steps before and after it (colors, stuffing, finishing)
public class Annotated implements Shape {
    private final Shape shape;
    private final List<String> before;
    private final List<String> after;

    public Annotated(Shape shape, List<String> before, List<String> after) {
        this.shape = shape;
        this.before = before;
        this.after = after;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        List<Round> rounds = new ArrayList<>();
        before.forEach(text -> rounds.add(Round.note(text)));
        rounds.addAll(shape.generate(gauge));
        after.forEach(text -> rounds.add(Round.note(text)));
        return rounds;
    }
}

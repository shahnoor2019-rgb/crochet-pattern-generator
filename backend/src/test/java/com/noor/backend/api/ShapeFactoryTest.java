package com.noor.backend.api;

import com.noor.backend.engine.*;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ShapeFactoryTest {

    private GenerateRequest.PartInput part(String type, double diameter, Double height) {
        return new GenerateRequest.PartInput("part", type, diameter, height);
    }

    @Test
    void createsEachShapeType() {
        assertInstanceOf(Circle.class, ShapeFactory.create(part("circle", 2, null)));
        assertInstanceOf(Sphere.class, ShapeFactory.create(part("sphere", 2, null)));
        assertInstanceOf(HalfSphere.class, ShapeFactory.create(part("halfSphere", 2, null)));
        assertInstanceOf(Oval.class, ShapeFactory.create(part("oval", 2, 3.0)));
        assertInstanceOf(Cylinder.class, ShapeFactory.create(part("cylinder", 2, 3.0)));
        assertInstanceOf(Cone.class, ShapeFactory.create(part("CONE", 2, 3.0)));
        assertInstanceOf(Rectangle.class, ShapeFactory.create(part("rectangle", 2, 1.0)));
    }

    @Test
    void coneWithoutHeightIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> ShapeFactory.create(part("cone", 2, null)));
    }

    @Test
    void unknownTypeIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> ShapeFactory.create(part("star", 2, null)));
    }

    private GenerateRequest.PartInput named(String kind, double diameter, Double height) {
        return new GenerateRequest.PartInput("part", "circle", diameter, height, kind);
    }

    @Test
    void createsLibraryParts() {
        assertInstanceOf(FlatEar.class, ShapeFactory.create(named("flatEar", 1.5, null)));
        assertInstanceOf(SafetyEyes.class, ShapeFactory.create(named("safetyEye", 0.35, null)));
        assertInstanceOf(EmbroideredEye.class, ShapeFactory.create(named("sleepyEye", 0.5, 0.15)));
        assertInstanceOf(Annotated.class, ShapeFactory.create(named("beak", 0.6, 0.6)));
    }

    @Test
    void basicKindOrNoKindUsesTheType() {
        assertInstanceOf(Sphere.class, ShapeFactory.create(new GenerateRequest.PartInput("p", "sphere", 2, null, "sphere")));
        assertInstanceOf(Sphere.class, ShapeFactory.create(new GenerateRequest.PartInput("p", "sphere", 2, null, null)));
    }

    @Test
    void everyLibraryPartGeneratesAPattern() {
        Gauge gauge = new Gauge(4, 4);
        List<String> kinds = List.of("roundHead", "eggBody", "pearBody", "snout", "muzzle", "beak", "nose",
                "safetyEye", "roundEye", "ovalEye", "sleepyEye", "roundEar", "flatEar", "pointyEar",
                "floppyEar", "arm", "leg", "paw", "wing", "tail");
        for (String kind : kinds) {
            List<Round> rounds = ShapeFactory.create(named(kind, 1, 1.5)).generate(gauge);
            assertFalse(rounds.isEmpty(), kind);
        }
    }

    @Test
    void beakIsWorkedInAContrastingColor() {
        List<Round> rounds = ShapeFactory.create(named("beak", 0.6, 0.6)).generate(new Gauge(4, 4));
        assertTrue(rounds.get(0).isNote());
        assertTrue(rounds.get(0).instruction().contains("contrasting color"));
    }

    @Test
    void unknownKindIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> ShapeFactory.create(named("tentacle", 1, 1.0)));
    }

    @Test
    void customShapeUsesItsDrawnProfile() {
        var profile = new GenerateRequest.ProfileInput(
                List.of(new GenerateRequest.PointInput(0, 0), new GenerateRequest.PointInput(1, 1),
                        new GenerateRequest.PointInput(0, 2)), false, false);
        var part = new GenerateRequest.PartInput("Blob", "oval", 2, 2.0, "custom", profile);
        assertInstanceOf(CustomShape.class, ShapeFactory.create(part));
    }

    @Test
    void customShapeWithoutAProfileIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> ShapeFactory.create(named("custom", 2, 2.0)));
    }
}

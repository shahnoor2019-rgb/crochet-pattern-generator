package com.noor.backend.api;

import com.noor.backend.engine.*;
import org.junit.jupiter.api.Test;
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
}
package com.noor.backend.api;

import com.noor.backend.engine.*;

public class ShapeFactory {

    public static Shape create(GenerateRequest.PartInput part) {
        String type = part.type().toLowerCase();
        return switch (type) {
            case "circle" -> new Circle(part.diameter());
            case "sphere" -> new Sphere(part.diameter());
            case "halfsphere" -> new HalfSphere(part.diameter());
            case "oval" -> new Oval(part.diameter(), requireHeight(part));
            case "cylinder" -> new Cylinder(part.diameter(), requireHeight(part));
            case "cone" -> new Cone(part.diameter(), requireHeight(part));
            case "rectangle" -> new Rectangle(part.diameter(), requireHeight(part));
            default -> throw new IllegalArgumentException("Unknown shape type: " + part.type());
        };
    }

    private static double requireHeight(GenerateRequest.PartInput part) {
        if (part.height() == null) {
            throw new IllegalArgumentException("Height is required for " + part.type());
        }
        return part.height();
    }
}
package com.noor.backend.api;

import com.noor.backend.engine.*;
import java.util.List;

public class ShapeFactory {

    private static final String SEW_OPEN_EDGE = "Fasten off, leaving a long tail, and sew the open edge on.";

    public static Shape create(GenerateRequest.PartInput part) {
        if (part.kind() != null && !part.kind().isBlank()) {
            Shape named = named(part);
            if (named != null) return named;
        }
        return basic(part);
    }

    private static Shape basic(GenerateRequest.PartInput part) {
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

    // Parts from the library. Returns null for the basic shapes' own names, so they fall through to basic().
    private static Shape named(GenerateRequest.PartInput part) {
        double d = part.diameter();
        double h = part.height() != null && part.height() > 0 ? part.height() : d;
        return switch (part.kind()) {
            // Heads & bodies
            case "roundHead" -> new Annotated(new Sphere(d), List.of(), List.of(
                    "Stuff firmly as you go, and fit safety eyes before the opening gets small.",
                    "Fasten off and close the last 6 sts."));
            case "eggBody" -> new Annotated(new Oval(d, h), List.of(), List.of(
                    "Stuff firmly before the last few rounds.",
                    "Fasten off and close the last 6 sts."));
            case "pearBody" -> new Annotated(new PearBody(d, h), List.of(), List.of(
                    "Stuff firmly, especially the bottom, so it sits flat.",
                    "Fasten off and close the last 6 sts."));

            // Face
            case "snout" -> new Annotated(new Limb(d, d * 0.4), List.of(), List.of(
                    "Do not close the snout. Stuff it lightly.", SEW_OPEN_EDGE));
            case "muzzle" -> new Annotated(new FlatOval(d, h, Math.min(d, h) * 0.4), List.of(), List.of(
                    "Do not close the muzzle. Stuff it lightly.", SEW_OPEN_EDGE));
            case "beak" -> new Annotated(new Cone(d, h),
                    List.of("Use a contrasting color (yellow or orange works well)."),
                    List.of("Don't stuff it, or add just a pinch of stuffing.", SEW_OPEN_EDGE));
            case "nose" -> new Annotated(new FlatOval(d, h, 0),
                    List.of("Use black or dark brown yarn."),
                    List.of("Fasten off, leaving a long tail. Sew it flat onto the snout or face."));
            case "safetyEye" -> new SafetyEyes(d);
            case "roundEye" -> new Annotated(new Circle(d),
                    List.of("Use black yarn."),
                    List.of("Fasten off, leaving a long tail, and sew it on flat.",
                            "Embroider a small white highlight near the top."));
            case "ovalEye" -> new Annotated(new FlatOval(d, h, 0),
                    List.of("Use black yarn."),
                    List.of("Fasten off, leaving a long tail, and sew it on flat.",
                            "Embroider a small white highlight near the top."));
            case "sleepyEye" -> new EmbroideredEye(d);
            case "stitchedNose" -> new EmbroideredNose(d, h);

            // Drawn by the user as a side profile
            case "custom" -> custom(part.profile());

            // Ears
            case "roundEar" -> new Annotated(new Limb(d, d * 0.3), List.of(), List.of(
                    "Don't stuff. Flatten it and pinch the bottom edge so the ear cups forward.", SEW_OPEN_EDGE));
            case "flatEar" -> new FlatEar(d);
            case "pointyEar" -> new Annotated(new Cone(d, h), List.of(), List.of(
                    "Don't stuff. Flatten it so the increases sit along the sides.", SEW_OPEN_EDGE));
            case "floppyEar" -> new Annotated(new Limb(d, h), List.of(), List.of(
                    "Don't stuff. Flatten it so it hangs down.", SEW_OPEN_EDGE));

            // Limbs & tails
            case "arm" -> new Annotated(new Limb(d, h), List.of(), List.of(
                    "Stuff the hand end lightly and leave the top empty so the arm hangs naturally.",
                    "Flatten the opening and sew it to the body."));
            case "leg" -> new Annotated(new Limb(d, h), List.of(), List.of(
                    "Stuff firmly so the toy can stand.", SEW_OPEN_EDGE));
            case "paw" -> new Annotated(new Limb(d, h), List.of(), List.of("Stuff lightly.", SEW_OPEN_EDGE));
            case "wing" -> new Annotated(new Cone(d, h), List.of(), List.of(
                    "Don't stuff. Flatten it, then sc across the opening through both layers.",
                    "Sew the straight edge to the body."));
            case "tail" -> new Annotated(new Cone(d, h), List.of(), List.of("Stuff lightly.", SEW_OPEN_EDGE));

            case "circle", "sphere", "halfSphere", "oval", "cylinder", "cone", "rectangle" -> null;
            default -> throw new IllegalArgumentException("Unknown part: " + part.kind());
        };
    }

    static CustomShape custom(GenerateRequest.ProfileInput profile) {
        if (profile == null) {
            throw new IllegalArgumentException("A custom shape needs its drawn profile");
        }
        return new CustomShape(
                profile.points().stream().map(p -> new CustomShape.Point(p.radius(), p.depth())).toList(),
                profile.openTop(), profile.openBottom());
    }

    private static double requireHeight(GenerateRequest.PartInput part) {
        if (part.height() == null) {
            throw new IllegalArgumentException("Height is required for " + part.type());
        }
        return part.height();
    }
}

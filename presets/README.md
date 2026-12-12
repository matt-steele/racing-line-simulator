# Vehicle presets (CAR-4)

`vehicles.json` holds the baseline numbers for each car type: Kart, Coupe and Open-wheel. You can edit it directly on GitHub (pencil icon) without touching any code.

Each number is written as `{ "value": 165, "unit": "kg", "note": "..." }`:

- Change `value` freely.
- Keep `unit` exactly as it is. The app reads the number in that unit, and CI fails if the unit changes.
- `note` is free text for you; the app ignores it.
- Set `status` to `"researched"` once a car's numbers come from real testing or research.

## Allowed ranges

CI rejects any value outside these ranges and lists every problem it finds. To allow a wider range, change `src/core/vehicle/rules.ts`.

| Field | Unit | Min | Max | Meaning |
| --- | --- | --- | --- | --- |
| mass | kg | 50 | 3000 | Car plus driver |
| power | kW | 1 | 1500 | Peak power |
| grip | mu | 0.3 | 3 | Tyre friction coefficient |
| drag | m2 | 0.05 | 3 | Drag coefficient times frontal area (CdA) |
| downforce | m2 | 0 | 8 | Lift coefficient times area (ClA) |
| length | m | 1 | 6 | Overall length |
| width | m | 0.8 | 2.5 | Overall width |
| wheelbase | m | 0.7 | 4 | Front to rear axle; must be shorter than length |
| steeringRatio | ratio | 0.5 | 25 | Steering wheel degrees per road wheel degree |

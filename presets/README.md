# Presets

This folder holds two kinds of preset that ship with the app: vehicle baselines (`vehicles.json`) and built-in scenarios (`scenarios/`).

## Vehicle presets (CAR-4)

`vehicles.json` holds the baseline numbers for each car type: Kart, Coupe and Open-wheel. You can edit it directly on GitHub (pencil icon) without touching any code.

Each number is written as `{ "value": 165, "unit": "kg", "note": "..." }`:

- Change `value` freely.
- Keep `unit` exactly as it is. The app reads the number in that unit, and CI fails if the unit changes.
- `note` is free text for you; the app ignores it.
- Set `status` to `"researched"` once a car's numbers come from real testing or research.

### Allowed ranges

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

## Scenario presets (TRK-6)

Every `.rlsim` file in `scenarios/` appears under **☰ > Presets** in the app and opens in one tap, offline too. They are listed in file name order, so a number prefix such as `03-` sets the order.

To add or change one:

1. Build the scenario in the app (track, and optionally the line, brake and throttle ribbons and car).
2. Name it in **Track saves**, then tap **Export scenario** (or **Export track** for the track alone). The browser downloads a `.rlsim` file named after it.
3. Optionally open the file in a text editor and add a `"description"` line under `"name"`: it shows under the name in the Presets list.
4. Put the file in `scenarios/` (on GitHub: Add file > Upload files) and open a pull request. CI fails if any preset cannot be read or does not build a track.

A preset with no car keeps whichever car the user has; one exported with **Export scenario** carries its car and replaces theirs. A track preset starts with the default line and ribbons.

## The `.rlsim` file format (TRK-19)

A `.rlsim` file is plain JSON:

```json
{
  "format": "rls-file",
  "version": 1,
  "kind": "scenario",
  "name": "Hairpin onto long straight",
  "description": "Optional words shown under the name.",
  "createdAt": "2026-12-14T00:00:00.000Z",
  "scenario": { "format": "rls-scenario", "version": 1, "track": { "elements": [] } },
  "assets": { "<id>": { "dataUrl": "data:image/jpeg;base64,..." } }
}
```

- `kind` is `scenario` (track, line, ribbons and car), `track` (track only) or `car`. A `car` file has a `car` field holding a car save instead of `scenario`.
- `scenario` and `car` are the same versioned save files the app keeps on the device (TRK-9), so every upgrade step for saves also upgrades files. The envelope has its own `version` and upgrade steps in `src/storage/app-file.ts`.
- `assets` holds images the scenario refers to by id, such as a background photo (TRK-13). Saves on the device, share links (TRK-7) and cloud saves keep only the id and store the image once on their own; only a file embeds it.
- The app also opens a bare scenario or car save, as found in local storage.

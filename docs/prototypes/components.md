# UI revamp for v0.4.0

We go through the components one by one and record each choice here. Work on the app starts once
every row is decided. Prototypes live in folders next to this file.

| #   | Group              | Covers                                                                        | Choice                              |
| --- | ------------------ | ----------------------------------------------------------------------------- | ----------------------------------- |
| 1   | Buttons            | `Button`, all variants and sizes                                              | E, "Turbo" (`button-styles/`)       |
| 2   | Type and surfaces  | Fonts, headings, corners, borders, spacing, use of the palettes               | G2, "Broadcast" (`type-and-surfaces/`) |
| 3   | Text fields        | `Input`, `Textarea`, `Label`, field errors                                    | H1, "Boxed" (`text-fields/`)         |
| 4   | Pickers            | `NativeSelect`, `NamePicker`, `OpponentPicker`, `TypesPicker`                 | I1, "Solid" (`pickers/`)            |
| 5   | Toggles            | `Switch`, checkboxes, `ChoiceGroup`, Display options and theme choices        | J1, "Slant" (`toggles/`)            |
| 6   | Navigation         | Header tabs, menu drawer, `SectionMenu`, Slot rail and strip, Pokédex tabs    | K2, "Red line" (`navigation/`)      |
| 7   | Cards              | `Card`, Pokémon build card, `BuildSlot`, Dashboard cards                      | L1, "Ruled" (`cards/`)              |
| 8   | Lists and rows     | Team, Tournament, Round and Opponent rows, Opponent timeline                  | M1, "Ruled" (`lists-and-rows/`)     |
| 9   | Badges and icons   | `Badge`, legality, age division, Environment, type icons, move category       | N1, "Slant" (`badges-and-icons/`)   |
| 10  | Overlays           | `Dialog`, `AlertDialog`, `Sheet`, account and slot menus, Short card          | O1, "Ruled" (`overlays/`)           |
| 11  | Messages           | `Alert`, toast, sync bar, update banner, offline notices, empty states        | P1, "Ruled" (`messages/`)           |
| 12  | Data display       | Tables, statistics, win rate meter, type chart                                | Q1, "Ruled" (`data-display/`)       |
| 13  | Loading            | `Skeleton` screens                                                            | R1, "Ruled" (`loading/`)            |

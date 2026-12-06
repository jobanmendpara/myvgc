Work on Linear issue DEV-490, "Suggest a Placement after a Top cut loss":

> When the User saves a Top cut Round they lost, MyVGC should suggest the Placement that loss leaves them with, so they don't have to work it out. The Tournament page already shows a suggestion passed to it as `?placement=`, but nothing sends one yet.
>
> - Saving a Round, new or edited, answers with `suggestedPlacement`: the Placement the Top cut suggests, or null while the User is still in, if they never made Top cut, or once the Tournament has a Placement.
> - After a Round is saved, the web app opens the Tournament page with the suggestion.
>
> +++ Agent notes
>
> Put the rule in `packages/core` as `suggestedPlacement(rounds)`, returning the Placement or `undefined`.
>
> +++

---
anatomy:
  parts:
    label: .mdc-button__label
    icon: mat-icon
---

# Button

## Main action

Use one filled button for the main action of a screen.

```html example
<nn-button label="Save changes" icon="save" variant="filled" />
```

## Quiet action

Use an outlined or text button for a second action.

```html example
<nn-button variant="outlined">Cancel</nn-button>
<nn-button variant="text">Learn more</nn-button>
```

## Icon after the text

Put the icon at the end when the button moves something forward.

```html example
<nn-button label="Send" icon="send" iconPosition="end" variant="tonal" />
```

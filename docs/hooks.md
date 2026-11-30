# System Hooks

Hooks the Shadowrun 4e system calls for modules. Register with `Hooks.on(name, handler)`.

## `sr4.renderCharacterSheetHeader`

Lets a module add controls to the header of the character sheet.

|            |                                                                                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Called via | `Hooks.callAll` (return values are ignored)                                                                                                                                |
| When       | Once each time the character sheet frame is built (`_renderFrame`), after the default header controls are built. It does not run again on re-renders of the sheet content. |
| Not called | When the frame has no window header                                                                                                                                        |

**Arguments**

| Name     | Type                | Description                                                                             |
| -------- | ------------------- | --------------------------------------------------------------------------------------- |
| `sheet`  | `SR4CharacterSheet` | The sheet being rendered; `sheet.actor` is the character                                |
| `header` | `HTMLElement`       | The `.window-header` element. Use `prepend` to place controls before the existing ones. |

The system does not wait for handlers. Add elements synchronously, so they are in the frame before the window shows; elements added after an `await` appear with a short delay.

```js
Hooks.on('sr4.renderCharacterSheetHeader', (sheet, header) => {
  const button = document.createElement('a');
  button.innerHTML = '<i class="fas fa-star"></i>';
  button.addEventListener('click', () => console.log(sheet.actor.name));
  header.prepend(button);
});
```
